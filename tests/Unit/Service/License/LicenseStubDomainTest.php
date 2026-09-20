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
 * -> eval, dentro de um layout vendor/ real de Flarum. Cada teste renderiza o
 * stub num namespace próprio, então ele carrega no processo do PHPUnit sem
 * colidir funções/constantes — nada de shell-out (playbook §36).
 */
final class LicenseStubDomainTest extends TestCase
{
    private string $base;

    /** @var array<string, mixed> */
    private array $serverBackup;

    protected function setUp(): void
    {
        $this->serverBackup = $_SERVER;

        $base = sys_get_temp_dir() . '/mp_stub_test_' . bin2hex(random_bytes(6));
        mkdir($base . '/vendor/acme/ext/.marketplace', 0777, true);
        $this->base = (string) realpath($base);

        file_put_contents(
            $this->base . '/config.php',
            "<?php return ['url' => 'https://forum.example.com:8443/community'];\n"
        );
    }

    protected function tearDown(): void
    {
        $_SERVER = $this->serverBackup;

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
        unset($_SERVER['HTTP_HOST'], $_SERVER['SERVER_NAME']);

        $this->assertSame('forum.example.com', $this->detectDomain());
    }

    public function test_web_context_keeps_using_the_request_host(): void
    {
        $_SERVER['HTTP_HOST'] = 'shop.example.com';

        $this->assertSame('shop.example.com', $this->detectDomain());
    }

    public function test_port_is_dropped_so_the_server_accepts_the_hostname(): void
    {
        $_SERVER['HTTP_HOST'] = 'shop.example.com:8080';

        $this->assertSame('shop.example.com', $this->detectDomain());
    }

    /** Renderiza + ofusca + carrega o stub num namespace único e chama o detectDomain() dele. */
    private function detectDomain(): string
    {
        $ns = bin2hex(random_bytes(6));

        $tpl = (string) file_get_contents(__DIR__ . '/../../../../src/Service/templates/license-stub.php.tpl');
        $rendered = strtr($tpl, [
            '{{MARKETPLACE_URL}}'      => 'https://marketplace.test',
            '{{PACKAGE_NAME}}'         => 'acme/ext',
            '{{GENERATED_AT}}'         => '2026-09-20T00:00:00Z',
            '{{NAMESPACE_HASH}}'       => $ns,
            '{{IS_SAAS}}'              => '0',
            '{{SIGNATURE_PUBLIC_KEY}}' => base64_encode(str_repeat("\x01", 32)),
            '{{CACHE_HMAC_SALT}}'      => 'deadbeefdeadbeef',
            '{{LICENSE_KEY}}'          => 'mp_lic_' . str_repeat('ab', 20),
        ]);

        $paths = new Paths(['base' => $this->base, 'public' => $this->base, 'storage' => $this->base]);
        $stubFile = $this->base . '/vendor/acme/ext/.marketplace/license.php';
        file_put_contents($stubFile, (new LicenseObfuscator($paths))->obfuscate($rendered));

        // Closure estática: as variáveis do loader ofuscado não vazam para o teste.
        (static function (string $file): void {
            require $file;
        })($stubFile);

        $fn = '\\MpLicense_' . $ns . '\\detectDomain';
        $this->assertTrue(function_exists($fn), 'o stub entregue não definiu detectDomain()');

        return (string) $fn();
    }
}
