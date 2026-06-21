<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Yaml\Yaml;

/**
 * As páginas de curso resolvem traduções com prefixo dinâmico
 * (`this.t('x')` => `forum.courses.x` / `forum.course_store.x`). O
 * LocaleUsageTest só valida chaves LITERAIS no JS, então essas passam
 * batidas. Este teste fixa a lista de chaves usadas e garante que existem
 * (o LocaleParityTest cuida da paridade en↔pt-BR).
 */
final class CourseLocaleKeysTest extends TestCase
{
    /** @var array<string, mixed> */
    private array $tree;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tree = (array) Yaml::parseFile(dirname(__DIR__, 2) . '/locale/en.yml');
    }

    private function has(string $dotted): bool
    {
        $node = $this->tree['ramon-marketplace'] ?? null;
        foreach (explode('.', $dotted) as $seg) {
            if (! is_array($node) || ! array_key_exists($seg, $node)) return false;
            $node = $node[$seg];
        }
        return is_string($node);
    }

    public function test_course_player_and_list_keys_exist(): void
    {
        $keys = [
            'title', 'subtitle', 'stat_total', 'stat_in_progress', 'stat_done',
            'module_disabled', 'go_shop', 'empty', 'browse', 'retry', 'load_error',
            'no_access', 'back_to_courses', 'loading', 'no_lessons', 'lessons_n',
            'progress_n', 'lessons_done', 'lesson_n_of_m', 'enrolled', 'course_content',
            'watching', 'preview', 'code_invalid', 'unlock_code_label', 'unlock_code_hint',
            'copied', 'copy_code', 'locked_hint', 'unlock_prompt', 'unlock_button',
            'unlocking', 'video_not_ready',
        ];
        foreach ($keys as $k) {
            $this->assertTrue($this->has("forum.courses.$k"), "Falta forum.courses.$k em en.yml");
        }
    }

    public function test_course_store_keys_exist(): void
    {
        $keys = [
            'title', 'subtitle', 'hero_lead', 'hero_highlight', 'stat_courses',
            'stat_lessons', 'stat_free', 'search_placeholder', 'load_error', 'empty',
            'lessons_n', 'continue', 'view', 'free', 'owned', 'first_free',
        ];
        foreach ($keys as $k) {
            $this->assertTrue($this->has("forum.course_store.$k"), "Falta forum.course_store.$k em en.yml");
        }
    }
}
