<?php

namespace Tests\Unit\Service\License;

use Flarum\Foundation\Paths;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\LicenseObfuscator;

/**
 * Regressão do domínio que o stub do comprador envia ao `/license/check`.
 *
 * Em CLI (`flarum schedule:run` via cron, `cache:clear`) não existe HTTP_HOST.
 * O stub caía em gethostname(): o servidor rejeitava o nome da máquina com
 * `domain_invalid_domain` e o stub cacheava `ok=false` por 24h — cache que o
 * web também lê. A licença válida "morria" sozinha após o primeiro cron.
 *
 * O stub roda aqui como é entregue: template renderizado -> LicenseObfuscator
 * -> eval, num processo PHP limpo e num layout vendor/ real de Flarum.
 */
final class LicenseStubDomainTest extends TestCase
{
    private const NS = 'testns000000';

    private string $base;

    protected function setUp(): void
    {
        $base = sys_get_temp_dir() . '/mp_stub_test_' . bin2hex(random_bytes(6));
        mkdir($base . '/vendor/acme/ext/.marketplace', 0777, true);
        $this->base = (string) realpath($base);

        file_put_contents(
            $this->base . '/config.php',
            "<?php return ['url' => 'https://forum.example.com:8443/community'];\n"
        );

        $tpl = (string) file_get_contents(__DIR__ . '/../../../../src/Service/templates/license-stub.php.tpl');
        $rendered = strtr($tpl, [
            '{{MARKETPLACE_URL}}'      => 'https://marketplace.test',
            '{{PACKAGE_NAME}}'         => 'acme/ext',
            '{{GENERATED_AT}}'         => '2026-09-20T00:00:00Z',
            '{{NAMESPACE_HASH}}'       => self::NS,
            '{{IS_SAAS}}'              => '0',
            '{{SIGNATURE_PUBLIC_KEY}}' => base64_encode(str_repeat("\x01", 32)),
            '{{CACHE_HMAC_SALT}}'      => 'deadbeefdeadbeef',
            '{{LICENSE_KEY}}'          => 'mp_lic_' . str_repeat('ab', 20),
        ]);

        $paths = new Paths(['base' => $this->base, 'public' => $this->base, 'storage' => $this->base]);
        file_put_contents(
            $this->base . '/vendor/acme/ext/.marketplace/license.php',
            (new LicenseObfuscator($paths))->obfuscate($rendered)
        );

        file_put_contents($this->base . '/probe.php', <<<'PHP'
<?php
require $argv[1];
unset($_SERVER['HTTP_HOST'], $_SERVER['SERVER_NAME']);
if ($argv[3] !== '-') $_SERVER['HTTP_HOST'] = $argv[3];
require $argv[2];
echo 'DOMAIN=' . \MpLicense_testns000000\detectDomain();
PHP);
    }

    protected function tearDown(): void
    {
        $it = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($this->base, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $f) {
            $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
        }
        @rmdir($this->base);
    }

    public function test_cli_context_reports_the_forum_domain_not_the_machine_hostname(): void
    {
        $this->assertSame('forum.example.com', $this->detectDomain('-'));
    }

    public function test_web_context_keeps_using_the_request_host(): void
    {
        $this->assertSame('shop.example.com', $this->detectDomain('shop.example.com'));
    }

    public function test_port_is_dropped_so_the_server_accepts_the_hostname(): void
    {
        $this->assertSame('shop.example.com', $this->detectDomain('shop.example.com:8080'));
    }

    private function detectDomain(string $httpHost): string
    {
        $cmd = implode(' ', array_map('escapeshellarg', [
            PHP_BINARY,
            $this->base . '/probe.php',
            (string) realpath(__DIR__ . '/../../../../vendor/autoload.php'),
            $this->base . '/vendor/acme/ext/.marketplace/license.php',
            $httpHost,
        ]));
        $out = (string) shell_exec($cmd . ' 2>&1');

        $this->assertMatchesRegularExpression('/DOMAIN=/', $out, 'o stub entregue não executou: ' . $out);

        return (string) substr((string) strrchr($out, '='), 1);
    }
}
