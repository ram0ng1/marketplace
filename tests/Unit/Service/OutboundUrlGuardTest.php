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
            ['http://[::1]/check'],              // loopback v6
            ['http://[fc00::1]/check'],          // ULA
            ['http://[fd12:3456::1]/check'],     // ULA
            ['http://[fe80::1]/check'],          // link-local v6
            ['http://[::ffff:127.0.0.1]/check'],       // IPv4-mapped loopback
            ['http://[::ffff:169.254.169.254]/latest'],// IPv4-mapped metadata
            ['http://[::ffff:10.0.0.1]/check'],        // IPv4-mapped RFC1918
            ['http://[::7f00:1]/check'],               // IPv4-compat 127.0.0.1
            ['http://[64:ff9b::a00:1]/check'],   // NAT64 embutindo 10.0.0.1
            ['http://[64:ff9b::a9fe:a9fe]/x'],   // NAT64 embutindo 169.254.169.254
            ['http://[2002:7f00:1::1]/check'],   // 6to4 embutindo 127.0.0.1
            ['http://[2002:c0a8:101::1]/check'], // 6to4 embutindo 192.168.1.1
        ];
    }

    /**
     * IP literal público (v4 ou v6, inclusive NAT64/6to4 com IPv4 público
     * embutido) passa direto, sem depender de DNS.
     *
     * @return list<array{0: string, 1: string}>
     */
    public static function publicIpLiteralUrls(): array
    {
        return [
            ['https://8.8.8.8/x', '8.8.8.8'],
            ['https://[2606:4700:4700::1111]/x', '2606:4700:4700::1111'],
            ['https://[64:ff9b::808:808]/x', '64:ff9b::808:808'],
            ['https://[2002:808:808::1]/x', '2002:808:808::1'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('publicIpLiteralUrls')]
    public function test_accepts_public_ip_literals_without_dns(string $url, string $ip): void
    {
        $inspected = OutboundUrlGuard::inspect($url);

        $this->assertSame($ip, $inspected['ip']);
        $this->assertSame(443, $inspected['port']);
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

    public function test_curl_resolve_line_brackets_ipv6(): void
    {
        $line = OutboundUrlGuard::curlResolveLine([
            'host' => 'example.com',
            'ip'   => '2606:4700:4700::1111',
            'port' => 443,
        ]);

        $this->assertSame('example.com:443:[2606:4700:4700::1111]', $line);
    }
}
