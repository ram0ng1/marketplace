<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;

/**
 * Lê/grava o access token do GitHub cifrado EM REPOUSO na tabela de
 * settings (CWE-312, playbook §49). Usa XChaCha20-Poly1305 com chave
 * derivada de `marketplace_key` via {@see EnvelopeSecret}. Tokens legados em
 * texto plano continuam legíveis e são re-cifrados no próximo `set()`; blobs
 * cifrados pela chave legada fraca são lidos via candidata de decifração. Sem
 * libsodium AEAD, RECUSA gravar (lança {@see SecureStorageUnavailableException})
 * em vez de degradar para texto plano — o token é `repo`-scoped e um blob de
 * credencial viva em backup/dump é o bug que estamos evitando.
 */
class GitHubTokenStore
{
    protected const KEY = 'marketplace.github_token';
    protected const PREFIX = 'enc:';

    /** Domínio HKDF/legado da chave desta cifra. */
    protected const KEY_INFO = 'mp.token.key';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected EnvelopeSecret $envelope,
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

    /**
     * Persiste o token cifrado. Limpar (token vazio) sempre funciona; gravar um
     * token exige AEAD — sem ela, lança {@see SecureStorageUnavailableException}
     * e nada é escrito (fail-closed).
     *
     * @throws SecureStorageUnavailableException
     */
    public function set(string $token): void
    {
        $token = trim($token);
        if ($token === '') {
            $this->settings->set(self::KEY, '');
            return;
        }
        $this->settings->set(self::KEY, self::PREFIX . $this->encrypt($token));
    }

    protected function aeadAvailable(): bool
    {
        return function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
    }

    /**
     * @throws SecureStorageUnavailableException quando o host não expõe o AEAD
     */
    protected function encrypt(string $plain): string
    {
        if (! $this->aeadAvailable()) {
            $this->logger->error('[marketplace] libsodium AEAD ausente — recuso gravar github_token em texto plano.');
            throw new SecureStorageUnavailableException();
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
        foreach ($this->keyCandidates() as $key) {
            try {
                $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
            } catch (\Throwable) {
                continue;
            }
            if ($plain !== false) return $plain;
        }
        return null;
    }

    protected function key(): string
    {
        return $this->envelope->deriveKey(self::KEY_INFO);
    }

    /**
     * Chaves candidatas para decifração: a chave atual primeiro, depois a
     * derivação legada fraca — de modo que tokens cifrados antes do
     * provisionamento de `marketplace_key` continuem legíveis.
     *
     * @return list<string>
     */
    protected function keyCandidates(): array
    {
        $keys   = [$this->key()];
        $legacy = $this->envelope->legacyKey(self::KEY_INFO);
        if (! in_array($legacy, $keys, true)) {
            $keys[] = $legacy;
        }
        return $keys;
    }
}
