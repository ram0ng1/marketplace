<?php

declare(strict_types=1);

namespace Tests\Unit\Service;

use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\OutboundUrlGuard;

/**
 * SSRF (§14): o `license_domain` é customer-managed, então toda URL de saída
 * passa pelo guard antes do request. Faixas privadas/reservadas (RFC1918,
 * loopback, link-local incl. 169.254.169.254 da AWS) têm que ser recusadas;
 * scheme fora de http(s) e host malformado/localhost também.
 */
#[Group('security')]
final class OutboundUrlGuardTest extends TestCase
{
    public function test_rejects_malformed_url(): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('outbound: malformed url');
        OutboundUrlGuard::inspect('not-a-url');
    }

    public function test_rejects_non_http_scheme(): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('outbound: scheme not allowed');
        OutboundUrlGuard::inspect('ftp://example.com/file');
    }

    public function test_rejects_localhost(): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('outbound: host blocked');
        OutboundUrlGuard::inspect('http://localhost/check');
    }

    /**
     * @return list<array{0: string}>
     */
    public static function blockedIpUrls(): array
    {
        return [
            ['http://127.0.0.1/check'],          // loopback
            ['http://10.0.0.5/check'],           // RFC1918 /8
            ['http://172.16.0.1/check'],         // RFC1918 /12
            ['http://192.168.1.1/check'],        // RFC1918 /16
            ['http://169.254.169.254/latest'],   // AWS metadata link-local
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('blockedIpUrls')]
    public function test_rejects_private_and_reserved_ip_ranges(string $url): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('outbound: ip in blocked range');
        OutboundUrlGuard::inspect($url);
    }

    public function test_curl_resolve_line_pins_host_port_ip(): void
    {
        $line = OutboundUrlGuard::curlResolveLine([
            'host' => 'example.com',
            'ip'   => '93.184.216.34',
            'port' => 443,
        ]);

        $this->assertSame('example.com:443:93.184.216.34', $line);
    }
}
