<?php

declare(strict_types=1);

namespace Tests\Unit\Api\Controller;

use Laminas\Diactoros\ServerRequest;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Api\Controller\ComposerAuth;
use ReflectionMethod;

/**
 * §57 — token domain binding. O `Host` da requisição é a fonte AUTORITATIVA
 * (validada pelo TLS terminator) e `X-MP-Domain` é client-supplied: um atacante
 * com token roubado pode forjar `X-MP-Domain` para qualquer valor, então ele
 * NUNCA pode sobrepor o `Host`. Só vale como fallback quando o `Host` está
 * genuinamente ausente.
 */
#[Group('security')]
final class ComposerAuthTest extends TestCase
{
    private function detectDomain(ServerRequestInterface $request): string
    {
        $m = new ReflectionMethod(ComposerAuth::class, 'detectDomain');
        $m->setAccessible(true);

        return (string) $m->invoke(null, $request);
    }

    private function isDevDomain(string $domain): bool
    {
        $m = new ReflectionMethod(ComposerAuth::class, 'isDevDomain');
        $m->setAccessible(true);

        return (bool) $m->invoke(null, $domain);
    }

    public function test_host_header_is_authoritative_and_normalized(): void
    {
        $request = (new ServerRequest())->withHeader('Host', 'Real.Example.COM');

        $this->assertSame('real.example.com', $this->detectDomain($request));
    }

    public function test_host_port_is_stripped(): void
    {
        $request = (new ServerRequest())->withHeader('Host', 'real.example.com:8443');

        $this->assertSame('real.example.com', $this->detectDomain($request));
    }

    public function test_client_supplied_domain_never_overrides_host(): void
    {
        $request = (new ServerRequest())
            ->withHeader('Host', 'legit.example.com')
            ->withHeader('X-MP-Domain', 'attacker.evil');

        $this->assertSame('legit.example.com', $this->detectDomain($request));
    }

    public function test_client_supplied_domain_used_only_when_host_absent(): void
    {
        $request = (new ServerRequest())->withHeader('X-MP-Domain', 'fallback.example');

        $this->assertSame('fallback.example', $this->detectDomain($request));
    }

    public function test_no_host_and_no_custom_header_yields_empty(): void
    {
        $this->assertSame('', $this->detectDomain(new ServerRequest()));
    }

    public function test_dev_domains_detected(): void
    {
        $this->assertTrue($this->isDevDomain('localhost'));
        $this->assertTrue($this->isDevDomain('127.0.0.1'));
        $this->assertTrue($this->isDevDomain('composer.local'));
        $this->assertTrue($this->isDevDomain('shop.test'));
    }

    public function test_production_domain_is_not_dev(): void
    {
        $this->assertFalse($this->isDevDomain('example.com'));
    }
}
