<?php

namespace Tests\Unit\Service\License;

use Laminas\Diactoros\ServerRequest;
use Laminas\Diactoros\Stream;
use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Service\License\InboundSignature;

/**
 * Regressão crítica do gate de assinatura HMAC do endpoint inbound
 * `/license/check`. Sem este verificador, a rota — exempted de CSRF — vira
 * um oráculo público de enumeração de licenças.
 *
 * Cobre os ramos que NÃO tocam DB:
 *   1. headers ausentes -> unsigned_request
 *   2. formato malformado (timestamp/signature regex) -> unsigned_request
 *   3. drift de timestamp > 300s -> stale_timestamp
 *   4. body sem chave de licença -> unsigned_request
 *
 * O ramo "assinatura válida" precisa de Subscription/OrderItem em DB e está
 * coberto por teste de integração, não aqui.
 */
final class InboundSignatureTest extends TestCase
{
    private function buildRequest(array $headers, string $rawBody, array $parsedBody): ServerRequest
    {
        $stream = new Stream('php://temp', 'wb+');
        $stream->write($rawBody);
        $stream->rewind();

        $request = new ServerRequest([], [], null, 'POST', $stream);
        foreach ($headers as $name => $value) {
            $request = $request->withHeader($name, $value);
        }
        return $request->withParsedBody($parsedBody);
    }

    public function test_missing_signature_header_returns_unsigned_request(): void
    {
        $verifier = new InboundSignature();
        $request  = $this->buildRequest([
            InboundSignature::HEADER_TIMESTAMP => (string) time(),
        ], '{}', []);

        $result = $verifier->verify($request);

        $this->assertFalse($result['ok']);
        $this->assertSame('unsigned_request', $result['error']);
    }

    public function test_malformed_signature_format_returns_unsigned_request(): void
    {
        $verifier = new InboundSignature();
        $request  = $this->buildRequest([
            InboundSignature::HEADER_TIMESTAMP => (string) time(),
            InboundSignature::HEADER_SIGNATURE => 'not-a-hex-string',
        ], '{}', []);

        $result = $verifier->verify($request);

        $this->assertFalse($result['ok']);
        $this->assertSame('unsigned_request', $result['error']);
    }

    public function test_stale_timestamp_outside_skew_window_returns_stale_timestamp(): void
    {
        $verifier = new InboundSignature();
        $stale    = time() - (InboundSignature::SKEW_SECONDS + 60);
        $request  = $this->buildRequest([
            InboundSignature::HEADER_TIMESTAMP => (string) $stale,
            InboundSignature::HEADER_SIGNATURE => str_repeat('a', 64),
        ], '{}', []);

        $result = $verifier->verify($request);

        $this->assertFalse($result['ok']);
        $this->assertSame('stale_timestamp', $result['error']);
    }

    public function test_missing_license_key_in_body_returns_unsigned_request(): void
    {
        $verifier = new InboundSignature();
        $request  = $this->buildRequest([
            InboundSignature::HEADER_TIMESTAMP => (string) time(),
            InboundSignature::HEADER_SIGNATURE => str_repeat('a', 64),
        ], '{}', ['key' => '']);

        $result = $verifier->verify($request);

        $this->assertFalse($result['ok']);
        $this->assertSame('unsigned_request', $result['error']);
    }
}
