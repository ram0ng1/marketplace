<?php

namespace Ramon\Marketplace\Service;

use Psr\Log\LoggerInterface;

/**
 * Cifra/decifra tokens de terceiros (ex.: access token do GitHub do vendedor)
 * EM REPOUSO (CWE-312, playbook §49), com XChaCha20-Poly1305 e chave derivada
 * de `marketplace_key` via {@see EnvelopeSecret} (genérica para persistir em
 * qualquer coluna). Valores em texto plano legados continuam legíveis; blobs
 * cifrados pela chave legada fraca também, via candidata de decifração. Sem
 * libsodium AEAD, RECUSA cifrar (lança {@see SecureStorageUnavailableException})
 * em vez de devolver texto plano — o token é `repo`-scoped e persistir a
 * credencial em claro é o bug evitado.
 */
class TokenCipher
{
    protected const PREFIX = 'enc:';

    /** Domínio HKDF/legado da chave desta cifra. */
    protected const KEY_INFO = 'mp.token.key';

    public function __construct(
        protected EnvelopeSecret $envelope,
        protected LoggerInterface $logger,
    ) {}

    /**
     * Cifra para armazenar. Devolve `enc:<base64>` (ou '' para entrada vazia).
     *
     * @throws SecureStorageUnavailableException quando o host não expõe o AEAD
     */
    public function encrypt(string $plain): string
    {
        $plain = trim($plain);
        if ($plain === '') {
            return '';
        }
        if (! $this->aeadAvailable()) {
            $this->logger->error('[marketplace] libsodium AEAD ausente — recuso cifrar token em texto plano.');
            throw new SecureStorageUnavailableException();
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
        foreach ($this->keyCandidates() as $key) {
            try {
                $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
            } catch (\Throwable) {
                continue;
            }
            if ($plain !== false) {
                return $plain;
            }
        }

        return '';
    }

    protected function aeadAvailable(): bool
    {
        return function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
    }

    protected function key(): string
    {
        return $this->envelope->deriveKey(self::KEY_INFO);
    }

    /**
     * Chaves candidatas para decifração: a chave atual primeiro, depois a
     * derivação legada fraca — de modo que blobs cifrados antes do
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
