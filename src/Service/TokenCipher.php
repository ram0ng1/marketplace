<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Psr\Log\LoggerInterface;

/**
 * Cifra/decifra tokens de terceiros (ex.: access token do GitHub do vendedor)
 * EM REPOUSO (CWE-312, playbook §49), com XChaCha20-Poly1305 e chave derivada
 * de `marketplace_key` (mesma lógica do GitHubTokenStore, porém genérica para
 * persistir em qualquer coluna). Valores em texto plano legados continuam
 * legíveis. Sem libsodium AEAD, degrada para texto plano com aviso — o token é
 * revogável, então preferimos não quebrar o fluxo OAuth em hosts sem a primitiva.
 */
class TokenCipher
{
    protected const PREFIX = 'enc:';

    public function __construct(
        protected Config $config,
        protected LoggerInterface $logger,
    ) {}

    /** Cifra para armazenar. Devolve `enc:<base64>` ou, sem AEAD, o texto plano. */
    public function encrypt(string $plain): string
    {
        $plain = trim($plain);
        if ($plain === '') {
            return '';
        }
        if (! $this->aeadAvailable()) {
            $this->logger->warning('[marketplace] libsodium AEAD ausente — token gravado em texto plano.');
            return $plain;
        }
        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $ct = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain, '', $nonce, $this->key());

        return self::PREFIX . base64_encode($nonce . $ct);
    }

    /** Decifra um valor vindo do armazenamento (aceita texto plano legado). */
    public function decrypt(string $stored): string
    {
        $stored = trim($stored);
        if ($stored === '') {
            return '';
        }
        if (! str_starts_with($stored, self::PREFIX)) {
            return $stored;
        }
        if (! $this->aeadAvailable()) {
            return '';
        }
        $blob = base64_decode(substr($stored, strlen(self::PREFIX)), true);
        if ($blob === false) {
            return '';
        }
        $nlen = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
        if (strlen($blob) <= $nlen) {
            return '';
        }
        $nonce = substr($blob, 0, $nlen);
        $ct = substr($blob, $nlen);
        try {
            $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $this->key());
        } catch (\Throwable) {
            return '';
        }

        return $plain === false ? '' : $plain;
    }

    protected function aeadAvailable(): bool
    {
        return function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
    }

    protected function key(): string
    {
        $secret = $this->config[LicenseSigner::CONFIG_KEY] ?? null;
        if (is_string($secret) && $secret !== '') {
            return hash_hkdf('sha256', $secret, 32, 'mp.token.key');
        }
        $url = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');

        return hash('sha256', 'mp.token.key|'.$url.'|'.$path, true);
    }
}
