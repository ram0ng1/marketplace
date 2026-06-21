<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use GuzzleHttp\ClientInterface;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\GitHubReleaseImporter;
use Ramon\Marketplace\Service\GitHubTokenStore;
use Ramon\Marketplace\Service\TokenCipher;
use ReflectionMethod;

/**
 * Regressão de SSRF / vazamento de token no importador do GitHub: toda URL
 * (asset, zipball, next-link) é validada contra a allowlist de hosts ANTES
 * de qualquer GET que carregue o Bearer token, e owner/repo são validados.
 */
#[Group('security')]
final class GitHubReleaseImporterSecurityTest extends TestCase
{
    private ClientInterface $http;

    private GitHubReleaseImporter $importer;

    protected function setUp(): void
    {
        parent::setUp();

        $this->http = Mockery::mock(ClientInterface::class);
        $logger = Mockery::mock(LoggerInterface::class);
        $logger->shouldReceive('warning')->byDefault();
        $tokenStore = Mockery::mock(GitHubTokenStore::class);
        $tokenStore->shouldReceive('get')->andReturn('secret-token')->byDefault();

        $this->importer = new GitHubReleaseImporter(
            $this->http,
            Mockery::mock(FilesystemFactory::class),
            Mockery::mock(BusDispatcher::class),
            $logger,
            Mockery::mock(SettingsRepositoryInterface::class),
            $tokenStore,
            Mockery::mock(TokenCipher::class),
        );
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    private function call(string $method, mixed ...$args): mixed
    {
        $ref = new ReflectionMethod($this->importer, $method);
        $ref->setAccessible(true);

        return $ref->invoke($this->importer, ...$args);
    }

    public function test_split_repo_accepts_valid_owner_repo(): void
    {
        $this->assertSame(['owner', 'repo'], $this->call('splitRepo', 'owner/repo'));
        $this->assertSame(['owner', 'repo'], $this->call('splitRepo', 'https://github.com/owner/repo.git'));
    }

    public function test_split_repo_rejects_traversal_and_malformed(): void
    {
        foreach (['../../x', 'owner/..', '..%2f..', 'owner', 'ow ner/repo', 'owner/re/po'] as $bad) {
            $result = $this->call('splitRepo', $bad);
            $this->assertSame([null, null], $result, "deveria rejeitar: {$bad}");
        }
    }

    public function test_is_allowed_host_classifies_github_only(): void
    {
        foreach ([
            'https://api.github.com/repos/o/r/releases',
            'https://codeload.github.com/o/r/zip',
            'https://objects.githubusercontent.com/x',
            'https://github.com/o/r',
        ] as $ok) {
            $this->assertTrue($this->call('isAllowedHost', $ok), "deveria permitir: {$ok}");
        }

        foreach ([
            'https://evil.example/x.zip',
            'https://api.github.com.evil.com/x',
            'http://169.254.169.254/latest/meta-data',
            '',
        ] as $bad) {
            $this->assertFalse($this->call('isAllowedHost', $bad), "deveria bloquear: {$bad}");
        }
    }

    public function test_download_to_blocks_non_github_host_without_request(): void
    {
        $this->http->shouldReceive('request')->never();
        $disk = Mockery::mock();

        $this->assertFalse($this->call('downloadTo', 'https://evil.example/x.zip', $disk, 'digital/x.zip'));
    }

    public function test_request_blocks_non_github_host_without_request(): void
    {
        $this->http->shouldReceive('request')->never();

        $this->assertNull($this->call('request', 'GET', 'https://evil.example/api', []));
    }
}
