<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Guest;
use Flarum\User\User;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Database\Schema\Blueprint;
use Laminas\Diactoros\ServerRequest;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Api\Controller\DownloadLessonVideoController;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Service\CourseAccess;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\TicketLinkSigner;
use Ramon\Marketplace\Service\VideoCipher;
use Tests\Support\Database;

/**
 * Regressão do bypass de controle de acesso no streaming de vídeo de aula:
 * aulas pagas (não-preview) exigem SEMPRE actor autenticado com acesso; um
 * visitante de posse apenas do link assinado não consegue mais baixar. Aulas
 * preview continuam públicas.
 */
#[Group('security')]
final class DownloadLessonVideoControllerTest extends TestCase
{
    private TicketLinkSigner $signer;

    private string $secret;

    protected function setUp(): void
    {
        parent::setUp();

        $conn = Database::use('sqlite');
        if ($conn === null) {
            $this->markTestSkipped('SQLite connection unavailable.');
        }

        $schema = $conn->getSchemaBuilder();
        foreach (['marketplace_course_lessons', 'marketplace_courses'] as $t) {
            $schema->dropIfExists($t);
        }

        $schema->create('marketplace_courses', function (Blueprint $table) {
            $table->increments('id');
            $table->string('title');
            $table->integer('unlock_threshold_pct')->default(90);
            $table->integer('heartbeat_interval')->default(10);
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        $schema->create('marketplace_course_lessons', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('course_id');
            $table->string('title');
            $table->integer('position')->default(0);
            $table->string('source')->default('upload');
            $table->string('video_url')->nullable();
            $table->string('file_path')->nullable();
            $table->integer('duration_seconds')->default(0);
            $table->string('mime_type')->nullable();
            $table->boolean('is_preview')->default(false);
            $table->timestamps();
        });

        $this->secret = str_repeat('b', 64);
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->with('marketplace.ticket_signing_secret')->andReturn($this->secret);
        $settings->shouldReceive('get')->with('marketplace.ticket_link_ttl', '360')->andReturn('360');
        $settings->shouldReceive('set')->withAnyArgs()->andReturnNull();
        $envelope = new EnvelopeSecret(new Config([
            'url' => 'https://example.test',
            'marketplace_key' => bin2hex(random_bytes(16)),
        ]), new NullLogger(), new Paths([
            'base' => sys_get_temp_dir(),
            'public' => sys_get_temp_dir(),
            'storage' => sys_get_temp_dir(),
            'vendor' => sys_get_temp_dir(),
        ]));
        $this->signer = new TicketLinkSigner($settings, $envelope);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function makeLesson(bool $preview): CourseLesson
    {
        $course = Course::create(['title' => 'C', 'unlock_threshold_pct' => 90, 'heartbeat_interval' => 10, 'active' => true]);

        return CourseLesson::create([
            'course_id'        => $course->id,
            'title'            => 'L',
            'position'         => 1,
            'source'           => 'upload',
            'file_path'        => 'video.mp4',
            'duration_seconds' => 10,
            'mime_type'        => 'video/mp4',
            'is_preview'       => $preview,
        ]);
    }

    /** Disco que "serve" o arquivo, para que um bypass do gate retorne 200. */
    private function workingFilesystem(): FilesystemFactory
    {
        $disk = Mockery::mock();
        $disk->shouldReceive('exists')->andReturn(true);
        $disk->shouldReceive('path')->andReturn('/tmp/video.mp4');
        $disk->shouldReceive('size')->andReturn(10);
        $disk->shouldReceive('readStream')->andReturnUsing(fn () => fopen('php://temp', 'r'));

        $factory = Mockery::mock(FilesystemFactory::class);
        $factory->shouldReceive('disk')->with('marketplace-private')->andReturn($disk);

        return $factory;
    }

    private function cipher(): VideoCipher
    {
        $cipher = Mockery::mock(VideoCipher::class);
        $cipher->shouldReceive('readHeader')->andReturn(null);

        return $cipher;
    }

    private function request(int $lessonId, User $actor): ServerRequest
    {
        $params = $this->signer->signParams('lesson_' . $lessonId, $lessonId);
        $query = ['token' => $params['token'], 'expires' => $params['expires'], 'sig' => $params['sig']];

        $request = new ServerRequest([], [], null, 'GET', 'php://temp', [], [], $query);

        return RequestUtil::withActor($request, $actor);
    }

    public function test_guest_cannot_stream_paid_lesson(): void
    {
        $lesson = $this->makeLesson(preview: false);
        $access = Mockery::mock(CourseAccess::class);
        $controller = new DownloadLessonVideoController($this->signer, $this->workingFilesystem(), $access, $this->cipher());

        $this->expectException(RouteNotFoundException::class);
        $controller->handle($this->request($lesson->id, new Guest()));
    }

    public function test_authenticated_non_owner_cannot_stream_paid_lesson(): void
    {
        $lesson = $this->makeLesson(preview: false);
        $access = Mockery::mock(CourseAccess::class);
        $access->shouldReceive('canAccess')->andReturn(false);
        $access->shouldReceive('isLessonUnlocked')->andReturn(false);
        $controller = new DownloadLessonVideoController($this->signer, $this->workingFilesystem(), $access, $this->cipher());

        $this->expectException(RouteNotFoundException::class);
        $controller->handle($this->request($lesson->id, new User()));
    }

    public function test_owner_can_stream_paid_lesson(): void
    {
        $lesson = $this->makeLesson(preview: false);
        $access = Mockery::mock(CourseAccess::class);
        $access->shouldReceive('canAccess')->andReturn(true);
        $access->shouldReceive('isLessonUnlocked')->andReturn(true);
        $controller = new DownloadLessonVideoController($this->signer, $this->workingFilesystem(), $access, $this->cipher());

        $response = $controller->handle($this->request($lesson->id, new User()));
        $this->assertSame(200, $response->getStatusCode());
    }

    public function test_guest_can_stream_preview_lesson(): void
    {
        $lesson = $this->makeLesson(preview: true);
        $access = Mockery::mock(CourseAccess::class);
        $controller = new DownloadLessonVideoController($this->signer, $this->workingFilesystem(), $access, $this->cipher());

        $response = $controller->handle($this->request($lesson->id, new Guest()));
        $this->assertSame(200, $response->getStatusCode());
    }
}
