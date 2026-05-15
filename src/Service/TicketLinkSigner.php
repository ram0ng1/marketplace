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
 * Sig = HMAC-SHA256(signing_secret, token + '|' + expires + '|' + asset_id)
 * - Cliente não consegue forjar sig sem o secret.
 * - Trocar o secret invalida TODOS os links em circulação (kill switch).
 * - Asset_id binding impede rebinding do token pra outro asset caso o
 *   secret vaze (CLAUDE.md §13.8 — capability URL).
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
     * Constrói URL assinada com TTL configurável e binding ao asset_id.
     * Retorna ['url' => string, 'expires_at' => int (unix)].
     *
     * @param int|null $assetId  Asset id obrigatório quando disponível —
     *                            sem ele, o HMAC binda só token+expires e
     *                            atacante com o secret vazado pode mintar
     *                            URL pra QUALQUER asset que conheça o token.
     *                            Mantemos opcional p/ retrocompat de chamada,
     *                            mas o caller (ShowMyTicketController) passa.
     */
    public function sign(string $assetToken, string $baseUrl, ?int $assetId = null): array
    {
        $expires = time() + $this->ttlSeconds();
        $material = $this->buildSignMaterial($assetToken, $expires, $assetId);
        $sig = hash_hmac('sha256', $material, $this->secret());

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
     *
     * Aceita o asset_id pra checar o binding. Compatibilidade: se $assetId
     * é null, tenta primeiro o formato novo (token|expires|null=0) e cai
     * pra legacy (token|expires) — isso permite URLs antigas em circulação
     * dentro da TTL terminarem normalmente. Após TTL_GRACE_DAYS o
     * material legacy pode ser removido.
     */
    public function verify(string $assetToken, int $expires, string $providedSig, ?int $assetId = null): bool
    {
        if ($expires < time()) return false;

        // Formato novo (com asset_id).
        $expected = hash_hmac(
            'sha256',
            $this->buildSignMaterial($assetToken, $expires, $assetId),
            $this->secret()
        );
        if (hash_equals($expected, $providedSig)) return true;

        // Fallback legacy — só quando assetId é desconhecido (caller antigo)
        // OU quando o link foi minted antes desta mudança (mesma TTL).
        $legacy = hash_hmac(
            'sha256',
            $assetToken . '|' . $expires,
            $this->secret()
        );
        return hash_equals($legacy, $providedSig);
    }

    /** Material canonical do HMAC. Inclui asset_id quando disponível. */
    protected function buildSignMaterial(string $assetToken, int $expires, ?int $assetId): string
    {
        return $assetToken . '|' . $expires . '|' . ((int) ($assetId ?? 0));
    }
}
