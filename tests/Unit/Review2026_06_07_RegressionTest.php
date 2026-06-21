<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Regressões fechadas em 07/06/2026 (lote de melhorias do módulo de cursos +
 * sync GitHub). Asserts estruturais (§60.7) — não bootam o Flarum; falham só
 * se o fix for revertido.
 */
final class Review2026_06_07_RegressionTest extends TestCase
{
    private function src(string $rel): string
    {
        return (string) file_get_contents(dirname(__DIR__, 2) . '/src/' . $rel);
    }

    public function test_github_import_runs_inline_dispatchsync(): void
    {
        $c = $this->src('Api/Controller/Admin/ImportGithubReleasesController.php');
        $this->assertStringContainsString('dispatchSync(', $c, 'import deve rodar inline (sem depender de worker)');
    }

    public function test_importer_caps_per_run_and_reports_truncated(): void
    {
        $c = $this->src('Service/GitHubReleaseImporter.php');
        $this->assertStringContainsString('MAX_PER_RUN', $c);
        $this->assertStringContainsString("'truncated'", $c);
    }

    public function test_delete_lesson_video_avoids_static_find(): void
    {
        $c = $this->src('Api/Controller/Admin/DeleteLessonVideoController.php');
        $this->assertStringContainsString('Course::query()->find(', $c);
        $this->assertStringNotContainsString('Course::find(', $c);
    }

    public function test_course_endpoints_404_when_module_disabled(): void
    {
        foreach ([
            'Api/Controller/ListMyCoursesController.php',
            'Api/Controller/ShowMyCourseController.php',
            'Api/Controller/ListCourseProductsController.php',
        ] as $f) {
            $this->assertStringContainsString('RouteNotFoundException', $this->src($f), "$f deve 404 quando desativado");
        }
    }

    public function test_github_token_stored_via_vault(): void
    {
        $c = $this->src('Service/GitHubOAuth.php');
        $this->assertStringContainsString('tokenStore->set(', $c);
        $this->assertStringNotContainsString("settings->set('marketplace.github_token'", $c);
    }

    public function test_progress_credit_is_wall_clock_capped(): void
    {
        $c = $this->src('Service/CourseAccess.php');
        $this->assertStringContainsString('last_beat_at', $c);
        $this->assertStringContainsString('nowTs()', $c);
    }

    public function test_private_release_assets_download_via_api_url(): void
    {
        // Asset .zip de repo privado precisa baixar pela URL da API do asset
        // com octet-stream — o browser_download_url 404a com token.
        $c = $this->src('Service/GitHubReleaseImporter.php');
        $this->assertStringContainsString("\$asset['url']", $c);
        $this->assertStringContainsString('/releases/assets/', $c);
        $this->assertStringContainsString('application/octet-stream', $c);
        $this->assertStringNotContainsString("return (string) \$asset['browser_download_url']", $c);
    }
}
