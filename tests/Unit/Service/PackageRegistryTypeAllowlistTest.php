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
 * G1 — o `type` e o `extra` do composer.json vêm do ZIP do vendedor e são
 * servidos no packages.json do comprador. O `type` precisa ser coagido para uma
 * allowlist: um vendedor NÃO pode declarar `composer-plugin`/`composer-installer`
 * (execução no `composer require/update` do comprador via `activate()`), e as
 * chaves de `extra` que dirigem plugins/instaladores são removidas.
 */
#[Group('security')]
final class PackageRegistryTypeAllowlistTest extends TestCase
{
    protected function tearDown(): void
    {
        Mockery::close();
    }

    private function registry(): PackageRegistry
    {
        // Config é readonly (não mockável) e os helpers testados não usam as
        // dependências — instâncias reais mínimas bastam.
        return new PackageRegistry(
            new Config(['url' => 'https://loja.example.com']),
            new Paths(['base' => '/tmp', 'public' => '/tmp', 'storage' => '/tmp', 'vendor' => '/tmp']),
            Mockery::mock(FilesystemFactory::class),
        );
    }

    private function call(string $method, mixed ...$args): mixed
    {
        $ref = new ReflectionMethod(PackageRegistry::class, $method);
        $ref->setAccessible(true);

        return $ref->invoke($this->registry(), ...$args);
    }

    public function test_plugin_types_are_downgraded_to_library(): void
    {
        foreach (['composer-plugin', 'composer-installer', 'wordpress-plugin', 'foo-plugin', 'project', 'unknown', null, ''] as $bad) {
            $this->assertSame('library', $this->call('sanitizePackageType', $bad), "deveria coagir: ".var_export($bad, true));
        }
    }

    public function test_allowed_types_pass_through(): void
    {
        $this->assertSame('library', $this->call('sanitizePackageType', 'library'));
        $this->assertSame('metapackage', $this->call('sanitizePackageType', 'metapackage'));
    }

    public function test_sanitize_extra_strips_plugin_entrypoints(): void
    {
        $extra = [
            'class' => 'Evil\\Plugin',
            'plugin-modifies-downloads' => true,
            'branch-alias' => ['dev-main' => '1.x-dev'],
            'flarum-extension' => ['title' => 'X'],
        ];

        $clean = $this->call('sanitizeExtra', $extra);

        $this->assertArrayNotHasKey('class', $clean);
        $this->assertArrayNotHasKey('plugin-modifies-downloads', $clean);
        $this->assertArrayHasKey('branch-alias', $clean, 'metadados benignos preservados');
        $this->assertArrayHasKey('flarum-extension', $clean);
    }

    public function test_sanitize_extra_ignores_non_array(): void
    {
        $this->assertSame('x', $this->call('sanitizeExtra', 'x'));
    }
}
