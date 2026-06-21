<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;

/**
 * Lê/grava o access token do GitHub cifrado EM REPOUSO na tabela de
 * settings (CWE-312, playbook §49). Usa XChaCha20-Poly1305 com chave
 * derivada de `marketplace_key`. Tokens legados em texto plano continuam
 * legíveis e são re-cifrados no próximo `set()`. Sem libsodium AEAD,
 * degrada para texto plano com aviso no log — o token é revogável, então
 * preferimos não quebrar o fluxo OAuth em hosts sem a primitiva.
 */
class GitHubTokenStore
{
    protected const KEY = 'marketplace.github_token';
    protected const PREFIX = 'enc:';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected LoggerInterface $logger,
    ) {}

    public function get(): string
    {
        $raw = trim((string) $this->settings->get(self::KEY, ''));
        if ($raw === '') return '';
        if (str_starts_with($raw, self::PREFIX)) {
            return $this->decrypt(substr($raw, strlen(self::PREFIX))) ?? '';
        }
        return $raw;
    }

    public function set(string $token): void
    {
        $token = trim($token);
        if ($token === '') {
            $this->settings->set(self::KEY, '');
            return;
        }
        $enc = $this->encrypt($token);
        $this->settings->set(self::KEY, $enc !== null ? self::PREFIX . $enc : $token);
    }

    protected function aeadAvailable(): bool
    {
        return function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
    }

    protected function encrypt(string $plain): ?string
    {
        if (! $this->aeadAvailable()) {
            $this->logger->warning('[marketplace] libsodium AEAD ausente — github_token gravado em texto plano.');
            return null;
        }
        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $ct = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain, '', $nonce, $this->key());
        return base64_encode($nonce . $ct);
    }

    protected function decrypt(string $encoded): ?string
    {
        if (! $this->aeadAvailable()) return null;
        $blob = base64_decode($encoded, true);
        if ($blob === false) return null;
        $nlen = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
        if (strlen($blob) <= $nlen) return null;
        $nonce = substr($blob, 0, $nlen);
        $ct = substr($blob, $nlen);
        try {
            $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $this->key());
        } catch (\Throwable) {
            return null;
        }
        return $plain === false ? null : $plain;
    }

    protected function key(): string
    {
        $secret = $this->config[LicenseSigner::CONFIG_KEY] ?? null;
        if (is_string($secret) && $secret !== '') {
            return hash_hkdf('sha256', $secret, 32, 'mp.token.key');
        }
        $url = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');
        return hash('sha256', 'mp.token.key|' . $url . '|' . $path, true);
    }
}
