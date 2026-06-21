<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

/**
 * Regressões de segurança fechadas em 11/06/2026. Asserts estruturais (§60.7)
 * — não bootam o Flarum; falham só se o fix for revertido. Os comportamentos
 * em si têm testes dedicados (TicketLinkSignerTest,
 * GitHubReleaseImporterSecurityTest, DownloadLessonVideoControllerTest).
 */
#[Group('security')]
final class Review2026_06_11_SecurityFixesTest extends TestCase
{
    private function src(string $rel): string
    {
        return (string) file_get_contents(dirname(__DIR__, 2) . '/src/' . $rel);
    }

    public function test_lesson_video_enforces_access_for_non_preview(): void
    {
        $c = $this->src('Api/Controller/DownloadLessonVideoController.php');
        $this->assertStringContainsString('! $lesson->is_preview', $c);
        $this->assertStringContainsString('$actor->isGuest()', $c);
        $this->assertStringNotContainsString('if (! $actor->isGuest() && $lesson->course)', $c);
    }

    public function test_ticket_signer_drops_legacy_unbound_branch(): void
    {
        $c = $this->src('Service/TicketLinkSigner.php');
        $this->assertStringNotContainsString('$legacy', $c);
        $this->assertStringContainsString('buildSignMaterial', $c);
    }

    public function test_github_importer_has_host_allowlist(): void
    {
        $c = $this->src('Service/GitHubReleaseImporter.php');
        $this->assertStringContainsString('ALLOWED_HOSTS', $c);
        $this->assertStringContainsString('isAllowedHost', $c);
        $this->assertStringContainsString("'codeload.github.com'", $c);
    }

    public function test_github_importer_validates_owner_repo(): void
    {
        $c = $this->src('Service/GitHubReleaseImporter.php');
        $this->assertStringContainsString('[A-Za-z0-9._-]+', $c);
    }

    public function test_license_stub_revoke_writes_cache_with_hmac(): void
    {
        $stub = (string) file_get_contents(dirname(__DIR__, 2) . '/src/Service/templates/license-stub.php.tpl');
        $revokeBlock = substr($stub, (int) strpos($stub, "['ok' => true, 'reason' => \$reason]") - 600, 700);
        $this->assertStringContainsString('writeCache($cache,', $revokeBlock, 'revoke deve gravar via writeCache (com HMAC)');
        $this->assertStringNotContainsString('@file_put_contents($cache, json_encode([', $revokeBlock);
    }
}
