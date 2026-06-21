<?php

namespace Tests\Unit\Service;

use Flarum\User\User;
use Illuminate\Database\Schema\Blueprint;
use Mockery;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\LessonProgress;
use Ramon\Marketplace\Service\CourseAccess;
use Ramon\Marketplace\Service\ProductOwnership;
use Tests\Support\Database;

/**
 * Comportamento do gating de aulas: o crédito de tempo só conta avanços
 * contínuos (anti-seek), a conclusão gera o código único do comprador, a
 * próxima aula só abre após a anterior concluída e o código é vinculado
 * ao comprador (não serve para outra conta).
 */
final class CourseAccessTest extends TestCase
{
    private CourseAccess $access;

    protected function setUp(): void
    {
        parent::setUp();
        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('SQLite connection unavailable.');
        }

        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_lesson_progress', 'marketplace_course_lessons', 'marketplace_courses'] as $t) {
            $schema->dropIfExists($t);
        }

        $schema->create('marketplace_courses', function (Blueprint $table) {
            $table->increments('id');
            $table->string('title');
            $table->string('slug')->nullable();
            $table->text('overview')->nullable();
            $table->string('intro_video_url')->nullable();
            $table->string('image')->nullable();
            $table->integer('lesson_count')->default(0);
            $table->integer('unlock_threshold_pct')->default(90);
            $table->integer('heartbeat_interval')->default(10);
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        $schema->create('marketplace_course_lessons', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('course_id');
            $table->string('title');
            $table->text('description')->nullable();
            $table->integer('position')->default(0);
            $table->string('source')->default('embed');
            $table->string('video_url')->nullable();
            $table->string('file_path')->nullable();
            $table->string('original_filename')->nullable();
            $table->integer('file_size')->default(0);
            $table->string('mime_type')->nullable();
            $table->integer('duration_seconds')->default(0);
            $table->boolean('is_preview')->default(false);
            $table->timestamps();
        });

        $schema->create('marketplace_lesson_progress', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id');
            $table->integer('lesson_id');
            $table->integer('course_id');
            $table->integer('watched_seconds')->default(0);
            $table->integer('last_position')->default(0);
            $table->unsignedInteger('last_beat_at')->nullable();
            $table->boolean('completed')->default(false);
            $table->timestamp('completed_at')->nullable();
            $table->string('unlock_code')->nullable();
            $table->timestamps();
        });

        $this->access = new CourseAccess(Mockery::mock(ProductOwnership::class));
        $this->access->setClock(fn () => $this->now);
    }

    private int $now = 1_000_000;

    /**
     * Registra um heartbeat e avança o relógio simulado pelo intervalo,
     * emulando reprodução real (necessário com o teto anti-flood por tempo).
     */
    private function beat(User $u, CourseLesson $l, int $pos, int $advance = 10): LessonProgress
    {
        $p = $this->access->recordProgress($u, $l, $pos);
        $this->now += $advance;
        return $p;
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function makeCourse(int $threshold = 90, int $heartbeat = 10): Course
    {
        return Course::create([
            'title'                => 'Test course',
            'unlock_threshold_pct' => $threshold,
            'heartbeat_interval'   => $heartbeat,
        ]);
    }

    private function makeLesson(Course $course, int $position, int $duration = 100): CourseLesson
    {
        return CourseLesson::create([
            'course_id'        => $course->id,
            'title'            => 'Lesson ' . $position,
            'position'         => $position,
            'source'           => 'embed',
            'video_url'        => 'https://youtu.be/abc123',
            'duration_seconds' => $duration,
        ]);
    }

    private function user(int $id): User
    {
        $u = new User();
        $u->id = $id;
        return $u;
    }

    public function test_continuous_playback_completes_and_issues_code(): void
    {
        $course = $this->makeCourse(90, 10);
        $lesson = $this->makeLesson($course, 1, 100);
        $user = $this->user(1);

        $last = null;
        for ($pos = 10; $pos <= 100; $pos += 10) {
            $last = $this->beat($user, $lesson, $pos);
        }

        $this->assertTrue($last->completed);
        $this->assertNotEmpty($last->unlock_code);
        $this->assertGreaterThanOrEqual(90, $last->watched_seconds);
    }

    public function test_seek_does_not_credit_time(): void
    {
        $course = $this->makeCourse(90, 10);
        $lesson = $this->makeLesson($course, 1, 100);
        $user = $this->user(1);

        $this->access->recordProgress($user, $lesson, 10);
        $progress = $this->access->recordProgress($user, $lesson, 95);

        $this->assertSame(10, $progress->watched_seconds);
        $this->assertFalse($progress->completed);
    }

    public function test_skipping_to_end_does_not_complete(): void
    {
        $course = $this->makeCourse(70, 10);
        $lesson = $this->makeLesson($course, 1, 100);
        $user = $this->user(1);

        $this->access->recordProgress($user, $lesson, 10);
        $progress = $this->access->recordProgress($user, $lesson, 100);

        $this->assertSame(10, $progress->watched_seconds);
        $this->assertFalse($progress->completed);
        $this->assertNull($progress->unlock_code);
    }

    public function test_flooding_heartbeats_is_capped_by_wall_clock(): void
    {
        $course = $this->makeCourse(70, 10);
        $lesson = $this->makeLesson($course, 1, 100);
        $user = $this->user(1);

        // Cliente malicioso dispara heartbeats SEM o tempo real avançar
        // (relógio parado). Mesmo chegando ao fim, o crédito fica muito
        // abaixo do limiar — o anti-flood limita ao tempo de relógio.
        $last = null;
        for ($pos = 10; $pos <= 100; $pos += 10) {
            $last = $this->access->recordProgress($user, $lesson, $pos);
        }

        $this->assertLessThan(70, $last->watched_seconds);
        $this->assertFalse($last->completed);
    }

    public function test_watching_enough_but_not_reaching_end_does_not_complete(): void
    {
        $course = $this->makeCourse(70, 10);
        $lesson = $this->makeLesson($course, 1, 100);
        $user = $this->user(1);

        $last = null;
        for ($pos = 10; $pos <= 80; $pos += 10) {
            $last = $this->beat($user, $lesson, $pos);
        }

        $this->assertGreaterThanOrEqual(70, $last->watched_seconds);
        $this->assertFalse($last->completed);
    }

    public function test_next_lesson_locked_until_previous_completed(): void
    {
        $course = $this->makeCourse(90, 10);
        $l1 = $this->makeLesson($course, 1, 100);
        $this->makeLesson($course, 2, 100);
        $user = $this->user(1);

        $states = $this->access->lessonStates($user, $course);
        $this->assertTrue($states[0]['unlocked']);
        $this->assertFalse($states[1]['unlocked']);

        for ($pos = 10; $pos <= 100; $pos += 10) {
            $this->beat($user, $l1, $pos);
        }

        $states = $this->access->lessonStates($user, $course);
        $this->assertTrue($states[1]['unlocked']);
    }

    public function test_unlock_code_is_bound_to_buyer(): void
    {
        $course = $this->makeCourse(90, 10);
        $l1 = $this->makeLesson($course, 1, 100);
        $l2 = $this->makeLesson($course, 2, 100);
        $buyer = $this->user(1);
        $other = $this->user(2);

        $progress = null;
        for ($pos = 10; $pos <= 100; $pos += 10) {
            $progress = $this->beat($buyer, $l1, $pos);
        }
        $code = $progress->unlock_code;

        $this->assertTrue($this->access->validateUnlock($buyer, $l2, $code));
        $this->assertFalse($this->access->validateUnlock($other, $l2, $code));
        $this->assertFalse($this->access->validateUnlock($buyer, $l2, 'wrong-code'));
    }
}
