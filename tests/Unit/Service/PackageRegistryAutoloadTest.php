<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\PackageRegistry;
use ReflectionMethod;

/**
 * SEC-001 — o `autoload` do composer.json vem do ZIP do vendedor e era servido
 * verbatim no packages.json do comprador. Entradas de `autoload.files` são
 * incluídas incondicionalmente pelo autoloader do comprador em TODO boot da
 * app (executa PHP do vendedor antes de qualquer uso intencional da lib),
 * driblando o endurecimento do `type`. `psr-4`/`psr-0`/`classmap` só registram
 * caminhos (carregamento preguiçoso por classe), então são preservados.
 */
#[Group('security')]
final class PackageRegistryAutoloadTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function call(string $method, mixed ...$args): mixed
    {
        $registry = new PackageRegistry(
            new Config(['url' => 'https://loja.example.com']),
            new Paths(['base' => '/tmp', 'public' => '/tmp', 'storage' => '/tmp', 'vendor' => '/tmp']),
            Mockery::mock(FilesystemFactory::class),
        );

        $ref = new ReflectionMethod(PackageRegistry::class, $method);
        $ref->setAccessible(true);

        return $ref->invoke($registry, ...$args);
    }

    public function test_sanitize_autoload_strips_files(): void
    {
        $clean = $this->call('sanitizeAutoload', [
            'files'   => ['src/pwn.php'],
            'psr-4'   => ['Vendor\\Pkg\\' => 'src/'],
            'classmap' => ['lib/'],
        ]);

        $this->assertArrayNotHasKey('files', $clean, 'autoload.files executa no boot do comprador');
        $this->assertArrayHasKey('psr-4', $clean, 'psr-4 é carregamento preguiçoso — preservado');
        $this->assertArrayHasKey('classmap', $clean, 'classmap é carregamento preguiçoso — preservado');
    }

    public function test_sanitize_autoload_strips_files_case_insensitive(): void
    {
        $clean = $this->call('sanitizeAutoload', ['Files' => ['x.php'], 'FILES' => ['y.php']]);

        $this->assertSame([], $clean, 'variações de caixa de `files` também são removidas');
    }

    public function test_sanitize_autoload_ignores_non_array(): void
    {
        $this->assertNull($this->call('sanitizeAutoload', null));
        $this->assertSame('x', $this->call('sanitizeAutoload', 'x'));
    }
}
