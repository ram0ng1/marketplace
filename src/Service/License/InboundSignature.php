<?php

namespace Ramon\Marketplace\Service\License;

use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * Verifica que uma chamada inbound a `/license/check` carrega assinatura
 * HMAC-SHA256 do stub do cliente. O segredo compartilhado é a própria
 * `license_key` — o stub a conhece (foi injetada no ZIP por download), e o
 * servidor a olha pelos modelos `Subscription`/`OrderItem`.
 *
 * Sem assinatura válida o endpoint vira um oráculo de enumeração de chaves
 * acessível pela internet — exatamente o que `Extend\Csrf->exemptRoute()`
 * abre quando não há outro gate inbound.
 */
class InboundSignature
{
    /** Janela de tolerância para clock drift entre cliente e marketplace. */
    public const SKEW_SECONDS = 300;

    public const HEADER_TIMESTAMP = 'X-MP-Timestamp';
    public const HEADER_SIGNATURE = 'X-MP-Signature';

    /**
     * Verifica a assinatura HMAC e devolve o modelo de licença resolvido no
     * mesmo round-trip. O caller usa `model` em vez de re-consultar
     * `Subscription`/`OrderItem` por `license_key` — economiza duas queries
     * por chamada em um endpoint que cada extensão instalada bate a cada
     * page load.
     *
     * @return array{
     *   ok: bool,
     *   error?: string,
     *   license_key?: string,
     *   raw_body?: string,
     *   model?: Subscription|OrderItem|null
     * }
     */
    public function verify(ServerRequestInterface $request): array
    {
        $timestampHeader = $request->getHeaderLine(self::HEADER_TIMESTAMP);
        $signatureHeader = $request->getHeaderLine(self::HEADER_SIGNATURE);

        if ($timestampHeader === '' || $signatureHeader === '') {
            return ['ok' => false, 'error' => 'unsigned_request'];
        }

        if (! preg_match('/\A\d{1,15}\z/', $timestampHeader)) {
            return ['ok' => false, 'error' => 'unsigned_request'];
        }
        if (! preg_match('/\A[a-f0-9]{64}\z/i', $signatureHeader)) {
            return ['ok' => false, 'error' => 'unsigned_request'];
        }

        $timestamp = (int) $timestampHeader;
        if (abs(time() - $timestamp) > self::SKEW_SECONDS) {
            return ['ok' => false, 'error' => 'stale_timestamp'];
        }

        $body = (array) $request->getParsedBody();
        $key  = trim((string) ($body['key'] ?? ''));
        if ($key === '') {
            return ['ok' => false, 'error' => 'unsigned_request'];
        }

        $model = $this->resolveModel($key);
        if ($model === null) {
            return ['ok' => false, 'error' => 'invalid_license'];
        }

        $raw = (string) $request->getBody();
        $expected = hash_hmac('sha256', $timestamp . "\n" . $raw, $key);
        if (! hash_equals($expected, strtolower($signatureHeader))) {
            return ['ok' => false, 'error' => 'bad_signature'];
        }

        return [
            'ok'          => true,
            'license_key' => $key,
            'raw_body'    => $raw,
            'model'       => $model,
        ];
    }

    /**
     * Resolve a `license_key` apresentada para o modelo (Subscription ou
     * OrderItem) que carrega o segredo HMAC compartilhado. Hoje o segredo
     * é a própria chave — mesma string que o stub recebeu no download.
     * Centralizado aqui para uma futura rotação por par derivado.
     */
    protected function resolveModel(string $licenseKey): Subscription|OrderItem|null
    {
        $sub = Subscription::where('license_key', $licenseKey)->first();
        if ($sub) return $sub;

        return OrderItem::where('license_key', $licenseKey)->first();
    }
}
