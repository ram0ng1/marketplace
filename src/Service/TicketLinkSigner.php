<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Assina/valida URLs de download de tickets (pool unique_per_buyer).
 *
 * Por que: o `download_token` em DB é estável (rastreável, revogável),
 * mas a URL exposta no QR/link tem TTL curto (default 6 min). Cada vez
 * que o buyer abre /my/ticket, regeneramos a URL — se alguém tirar
 * print/share do QR, depois da janela o link explode.
 *
 * Formato da URL:
 *   /api/marketplace/asset?token={asset_token}&expires={unix}&sig={hmac}
 *
 * Sig = HMAC-SHA256(signing_secret, token + '|' + expires)
 * - Cliente não consegue forjar sig sem o secret.
 * - Trocar o secret invalida TODOS os links em circulação (kill switch).
 */
class TicketLinkSigner
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    /**
     * Retorna a chave HMAC. Gera/persiste na primeira chamada (lazy init).
     */
    protected function secret(): string
    {
        $key = (string) $this->settings->get('marketplace.ticket_signing_secret');
        if ($key === '' || strlen($key) < 32) {
            $key = bin2hex(random_bytes(32));
            $this->settings->set('marketplace.ticket_signing_secret', $key);
        }
        return $key;
    }

    public function ttlSeconds(): int
    {
        $ttl = (int) $this->settings->get('marketplace.ticket_link_ttl', '360');
        // Floor 30s, ceiling 24h — sane bounds.
        return max(30, min(86400, $ttl));
    }

    /**
     * Constrói URL assinada com TTL configurável.
     * Retorna ['url' => string, 'expires_at' => int (unix)].
     */
    public function sign(string $assetToken, string $baseUrl): array
    {
        $expires = time() + $this->ttlSeconds();
        $sig = hash_hmac('sha256', $assetToken . '|' . $expires, $this->secret());

        $url = rtrim($baseUrl, '/') . '/api/marketplace/asset?'
            . http_build_query([
                'token'   => $assetToken,
                'expires' => $expires,
                'sig'     => $sig,
            ]);

        return ['url' => $url, 'expires_at' => $expires];
    }

    /**
     * Verifica assinatura + expiração. Retorna true se a URL é válida.
     */
    public function verify(string $assetToken, int $expires, string $providedSig): bool
    {
        if ($expires < time()) return false;
        $expected = hash_hmac('sha256', $assetToken . '|' . $expires, $this->secret());
        return hash_equals($expected, $providedSig);
    }
}
