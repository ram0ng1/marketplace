<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Mockery;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\LicenseDomainGuard;

/**
 * §57/§13 — validação de hostname do binding de licença. `isValidHostname`
 * é a barreira contra hosts forjados (espaços, esquema embutido, porta, IPs
 * privados/reservados) e `isDevDomain` define quais hosts pulam o
 * enforcement. Um bug aqui torna o binding contornável ou rejeita clientes
 * legítimos.
 */
#[Group('security')]
final class LicenseDomainGuardTest extends TestCase
{
    private function guard(): LicenseDomainGuard
    {
        $settings = Mockery::mock(SettingsRepositoryInterface::class);
        $settings->shouldReceive('get')->andReturnUsing(fn ($k, $d = null) => $d);
        $logger = Mockery::mock(LoggerInterface::class);

        return new LicenseDomainGuard($settings, $logger);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }

    public function test_normalize_lowercases_and_trims(): void
    {
        $this->assertSame('example.com', LicenseDomainGuard::normalizeDomain('  Example.COM '));
        $this->assertSame('', LicenseDomainGuard::normalizeDomain('   '));
    }

    /**
     * Chamado de Set/2026: o stub até a 0.5.13 mandava o `HTTP_HOST` cru e um
     * fórum em `localhost:8080` era recusado como hostname inválido. O binding
     * é por hostname: a porta some na normalização, antes de qualquer decisão.
     *
     * @return list<array{0: string, 1: string}>
     */
    public static function authorities(): array
    {
        return [
            ['localhost:8080', 'localhost'],
            ['Forum.Example.com:8443', 'forum.example.com'],
            ['127.0.0.1:8000', '127.0.0.1'],
            ['[::1]:8080', '::1'],
            ['[::1]', '::1'],
            ['::1', '::1'],
            ['example.com', 'example.com'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('authorities')]
    public function test_normalize_reduces_authority_to_host(string $sent, string $expected): void
    {
        $this->assertSame($expected, LicenseDomainGuard::normalizeDomain($sent));
    }

    /**
     * Só uma porta numérica bem formada é descartada. O resto continua com `:`
     * e morre no `isValidHostname`, então a normalização não abre brecha.
     *
     * @return list<array{0: string}>
     */
    public static function malformedAuthorities(): array
    {
        return [['example.com:80:80'], ['example.com:abc'], ['example.com:'], ['example.com:999999']];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('malformedAuthorities')]
    public function test_malformed_authority_still_rejected_after_normalize(string $sent): void
    {
        $this->assertFalse(LicenseDomainGuard::isValidHostname(LicenseDomainGuard::normalizeDomain($sent)));
    }

    public function test_dev_domain_with_port_is_authorized_without_binding(): void
    {
        $guard = $this->guard();

        $this->assertTrue($guard->isDevDomain('localhost:8080'));
        $this->assertTrue($guard->isDevDomain('shop.test:8443'));
        $this->assertSame(
            ['allowed' => true, 'reason' => 'dev', 'count' => 0],
            $guard->authorize('MPK-qualquer', 'localhost:8080'),
        );
    }

    public function test_valid_hostnames_accepted(): void
    {
        $this->assertTrue(LicenseDomainGuard::isValidHostname('example.com'));
        $this->assertTrue(LicenseDomainGuard::isValidHostname('sub.example.co.uk'));
        $this->assertTrue(LicenseDomainGuard::isValidHostname('8.8.8.8'));
    }

    public function test_single_label_without_dot_rejected(): void
    {
        $this->assertFalse(LicenseDomainGuard::isValidHostname('localhost'));
    }

    /**
     * @return list<array{0: string}>
     */
    public static function malformedHosts(): array
    {
        return [
            [''],
            ['has space.com'],
            ['user@example.com'],
            ['foo/bar.com'],
            ['example.com:8080'],
            ['http://example.com'],
            ["evil.com\x00.com"],
            [str_repeat('a', 254) . '.com'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('malformedHosts')]
    public function test_malformed_hosts_rejected(string $host): void
    {
        $this->assertFalse(LicenseDomainGuard::isValidHostname($host));
    }

    /**
     * @return list<array{0: string}>
     */
    public static function privateOrReservedIps(): array
    {
        return [['10.0.0.1'], ['127.0.0.1'], ['192.168.0.1'], ['172.16.0.1']];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('privateOrReservedIps')]
    public function test_private_and_reserved_ipv4_rejected_as_hostname(string $ip): void
    {
        $this->assertFalse(LicenseDomainGuard::isValidHostname($ip));
    }

    public function test_dev_domains_detected(): void
    {
        $guard = $this->guard();

        $this->assertTrue($guard->isDevDomain('localhost'));
        $this->assertTrue($guard->isDevDomain('127.0.0.1'));
        $this->assertTrue($guard->isDevDomain(''));
        $this->assertTrue($guard->isDevDomain('shop.test'));
        $this->assertTrue($guard->isDevDomain('staging.local'));
        $this->assertTrue($guard->isDevDomain('LOCALHOST'));
    }

    public function test_production_domain_is_not_dev(): void
    {
        $this->assertFalse($this->guard()->isDevDomain('example.com'));
    }
}
