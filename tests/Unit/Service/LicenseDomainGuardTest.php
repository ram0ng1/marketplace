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
