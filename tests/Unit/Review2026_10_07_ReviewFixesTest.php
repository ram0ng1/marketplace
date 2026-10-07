<?php

namespace Tests\Unit;

use Flarum\Settings\SettingsRepositoryInterface;
use GuzzleHttp\ClientInterface;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Mockery;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Job\SyncGithubReleasesJob;
use Ramon\Marketplace\Service\GitHubReleaseImporter;
use Ramon\Marketplace\Service\GitHubTokenStore;
use Ramon\Marketplace\Service\TokenCipher;
use ReflectionMethod;

/**
 * Regressão da revisão de 07/10/2026: o import de releases do GitHub roda
 * inline (dispatchSync) e um lote podia segurar o request por 8 x 120 s (e em
 * `force` sem teto nenhum). Agora cada chamada inline tem orçamento de tempo,
 * timeout de download menor e cursor de continuação que o frontend repassa.
 */
final class Review2026_10_07_ReviewFixesTest extends TestCase
{
    private const ROOT = __DIR__ . '/../..';

    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function src(string $relative): string
    {
        $source = file_get_contents(self::ROOT . '/' . $relative);
        $this->assertNotFalse($source, "não foi possível ler $relative");

        return $source;
    }

    private function importer(): GitHubReleaseImporter
    {
        return new GitHubReleaseImporter(
            Mockery::mock(ClientInterface::class),
            Mockery::mock(FilesystemFactory::class),
            Mockery::mock(BusDispatcher::class),
            Mockery::mock(LoggerInterface::class),
            Mockery::mock(SettingsRepositoryInterface::class),
            Mockery::mock(GitHubTokenStore::class),
            Mockery::mock(TokenCipher::class),
        );
    }

    private function call(object $target, string $method, mixed ...$args): mixed
    {
        return (new ReflectionMethod($target, $method))->invoke($target, ...$args);
    }

    private function ids(array $releases): array
    {
        return array_map(fn (array $r) => (string) $r['id'], $releases);
    }

    public function test_releases_after_resumes_past_the_cursor(): void
    {
        $releases = [['id' => 30], ['id' => 20], ['id' => 10]];
        $importer = $this->importer();

        $this->assertSame(['30', '20', '10'], $this->ids($this->call($importer, 'releasesAfter', $releases, null)));
        $this->assertSame(['10'], $this->ids($this->call($importer, 'releasesAfter', $releases, '20')));
        $this->assertSame([], $this->call($importer, 'releasesAfter', $releases, '10'));
        // Cursor que sumiu (release apagado entre lotes) recomeça do início.
        $this->assertSame(['30', '20', '10'], $this->ids($this->call($importer, 'releasesAfter', $releases, '99')));
    }

    public function test_budget_only_applies_inline(): void
    {
        $importer = $this->importer();
        $now = microtime(true);

        $this->assertFalse($this->call($importer, 'budgetExhausted', $now - 3600, null));
        $this->assertFalse($this->call($importer, 'budgetExhausted', $now, 20));
        $this->assertTrue($this->call($importer, 'budgetExhausted', $now - 21, 20));
    }

    public function test_inline_worst_case_stays_under_common_web_timeout(): void
    {
        $budget = SyncGithubReleasesJob::INLINE_BUDGET_SECONDS;
        $download = (new \ReflectionClassConstant(GitHubReleaseImporter::class, 'DOWNLOAD_TIMEOUT_INLINE'))->getValue();
        $connect = (new \ReflectionClassConstant(GitHubReleaseImporter::class, 'CONNECT_TIMEOUT'))->getValue();

        // O último download pode começar no fim do orçamento; somado ao seu
        // timeout (que no curl já inclui a conexão), o lote não passa dos
        // 60 s típicos de PHP-FPM/nginx.
        $this->assertLessThan($download, $connect);
        $this->assertLessThan(60, $budget + $download);
    }

    public function test_download_uses_per_mode_timeout(): void
    {
        $c = $this->src('src/Service/GitHubReleaseImporter.php');

        $this->assertStringContainsString("'timeout'         => \$this->downloadTimeout", $c);
        $this->assertStringContainsString("'connect_timeout' => self::CONNECT_TIMEOUT", $c);
        $this->assertStringNotContainsString("'timeout'     => 120", $c);
        // Inline aplica o teto também em force (o cursor evita recomeçar do zero).
        $this->assertStringContainsString('(! $force || $inline) && $result[\'imported\'] >= self::MAX_PER_RUN', $c);
    }

    public function test_both_import_controllers_run_budgeted_and_return_cursor(): void
    {
        foreach ([
            'src/Api/Controller/Admin/ImportGithubReleasesController.php',
            'src/Api/Controller/ImportMyProductGithubReleasesController.php',
        ] as $file) {
            $c = $this->src($file);
            $this->assertStringContainsString('dispatchSync(new SyncGithubReleasesJob((int) $product->id, $force, SyncGithubReleasesJob::INLINE_BUDGET_SECONDS, $after))', $c, $file);
            $this->assertStringContainsString("'cursor'    => \$summary['cursor'] ?? null", $c, $file);
        }
    }

    public function test_frontends_loop_with_cursor(): void
    {
        foreach ([
            'js/src/admin/components/views/ProductFilesView.tsx',
            'js/src/forum/components/SellerProductModal.tsx',
        ] as $file) {
            $c = $this->src($file);
            $this->assertStringContainsString('after = r.data.cursor ?? null;', $c, $file);
            $this->assertStringContainsString('if (!r?.data?.truncated) break;', $c, $file);
        }
    }

    public function test_job_forwards_budget_and_cursor(): void
    {
        $job = new SyncGithubReleasesJob(7, true, 20, '123');

        $this->assertSame(20, $job->budgetSeconds);
        $this->assertSame('123', $job->after);
        // Fila/webhook seguem sem orçamento.
        $this->assertNull((new SyncGithubReleasesJob(7))->budgetSeconds);
    }
}
