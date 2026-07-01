<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;

class TicketLinkSigner
{
    protected const SECRET_KEY = 'marketplace.ticket_signing_secret';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected EnvelopeSecret $envelope,
    ) {}

    /**
     * Segredo HMAC dos links de ticket, cifrado EM REPOUSO na tabela settings
     * (CWE-312, playbook §49). Valores plaintext legados são migrados para
     * `enc:` PRESERVANDO o mesmo segredo — assinaturas e caches HMAC já
     * emitidos continuam válidos. Sem AEAD, mantém plaintext.
     */
    protected function secret(): string
    {
        $stored = (string) $this->settings->get(self::SECRET_KEY);

        if ($stored !== '') {
            if (str_starts_with($stored, EnvelopeSecret::ENC_PREFIX)) {
                $opened = $this->envelope->openSettingsSecret($stored);
                if ($opened !== null && strlen($opened) >= 32) {
                    return $opened;
                }
            } elseif (strlen($stored) >= 32) {
                $this->persistSecret($stored);
                return $stored;
            }
        }

        $secret = bin2hex(random_bytes(32));
        $this->persistSecret($secret);
        return $secret;
    }

    /** Grava o segredo selado (`enc:`), ou em texto plano se a AEAD faltar. */
    private function persistSecret(string $secret): void
    {
        $sealed = $this->envelope->sealSettingsSecret($secret);
        $this->settings->set(self::SECRET_KEY, $sealed ?? $secret);
    }

    public function ttlSeconds(): int
    {
        $ttl = (int) $this->settings->get('marketplace.ticket_link_ttl', '360');
        return max(30, min(86400, $ttl));
    }

    /**
     * Monta uma URL assinada bindada ao asset id com o TTL configurado.
     *
     * @return array{url: string, expires_at: int}
     *
     * @param int|null $assetId Binda o HMAC ao asset id sempre que disponível,
     *                          impedindo que um secret vazado mintarie tokens
     *                          cruzados entre assets.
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
     * Assina um token sem montar a URL do asset, permitindo que outros
     * endpoints (ex.: streaming de vídeo de aula) construam o próprio
     * caminho reaproveitando o mesmo HMAC bindado ao id.
     *
     * @return array{token: string, expires: int, sig: string}
     */
    public function signParams(string $token, ?int $assetId = null): array
    {
        $expires = time() + $this->ttlSeconds();
        $sig = hash_hmac('sha256', $this->buildSignMaterial($token, $expires, $assetId), $this->secret());

        return ['token' => $token, 'expires' => $expires, 'sig' => $sig];
    }

    public function verify(string $assetToken, int $expires, string $providedSig, ?int $assetId = null): bool
    {
        if ($expires < time()) return false;

        $expected = hash_hmac(
            'sha256',
            $this->buildSignMaterial($assetToken, $expires, $assetId),
            $this->secret()
        );
        return hash_equals($expected, $providedSig);
    }

    protected function buildSignMaterial(string $assetToken, int $expires, ?int $assetId): string
    {
        return $assetToken . '|' . $expires . '|' . ((int) ($assetId ?? 0));
    }
}
