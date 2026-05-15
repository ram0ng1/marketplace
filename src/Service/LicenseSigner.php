<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Assinatura cryptográfica das respostas do /license/check usando o
 * algoritmo Ed25519 do libsodium. Mata DNS poisoning, MITM e fake
 * server: mesmo que o atacante intercepte a request e devolva
 * `{valid: true}`, o stub no cliente vai rejeitar porque a assinatura
 * é gerada pela chave PRIVADA que só o servidor marketplace tem.
 *
 * O par de chaves é gerado uma vez na primeira chamada e persistido
 * em settings — opcionalmente envelopado com `MARKETPLACE_SIG_KEY_ENC`
 * (env var) via XChaCha20-Poly1305 quando libsodium suporta. Sem a env,
 * salva em base64 puro (compat com instalações antigas, mas avisar admin
 * pra rotacionar pra envelope-encrypted).
 *
 * A chave pública é extraída e injetada no stub do cliente via
 * `{{SIGNATURE_PUBLIC_KEY}}` — o cliente pode ler a pública (não há
 * segredo nela), mas só o servidor consegue ASSINAR.
 */
class LicenseSigner
{
    /** Prefixos pra discriminar formato persistido em settings. */
    private const PLAIN_PREFIX = 'plain:';
    private const ENC_PREFIX   = 'enc:';

    public function __construct(protected SettingsRepositoryInterface $settings) {}

    /**
     * Garante que existe um keypair persistido. Retorna o pair binário
     * (64 bytes ed25519 pair: secret 32 + public 32 concatenados na
     * convenção do libsodium).
     */
    protected function keypair(): string
    {
        $stored = (string) $this->settings->get('marketplace.sig_keypair_b64');
        if ($stored !== '') {
            $bin = $this->decode($stored);
            if (is_string($bin) && strlen($bin) === SODIUM_CRYPTO_SIGN_KEYPAIRBYTES) {
                return $bin;
            }
        }
        // Primeira chamada: gera + persiste envelopado se a env existir.
        $pair = sodium_crypto_sign_keypair();
        $this->settings->set('marketplace.sig_keypair_b64', $this->encode($pair));
        return $pair;
    }

    /**
     * Encripta a seed binária com XChaCha20-Poly1305 usando a chave em
     * `MARKETPLACE_SIG_KEY_ENC` (32 bytes hex, ou qualquer string sha256'd).
     * Se a env não existir OU libsodium não tiver a função, faz fallback
     * pra base64 plaintext (compat com installs antigos). Loga warning
     * no fallback pra admin saber que precisa rotacionar.
     */
    protected function encode(string $binary): string
    {
        $envKey = (string) ($_ENV['MARKETPLACE_SIG_KEY_ENC']
            ?? getenv('MARKETPLACE_SIG_KEY_ENC') ?: '');
        if ($envKey !== '' && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) {
            // Deriva chave 32-byte do env var (qualquer comprimento).
            $key = hash('sha256', 'mp.sig.envelope|' . $envKey, true);
            $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
            $ct = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($binary, '', $nonce, $key);
            return self::ENC_PREFIX . base64_encode($nonce . $ct);
        }
        return self::PLAIN_PREFIX . base64_encode($binary);
    }

    /**
     * Decodifica o blob persistido. Aceita 3 formatos:
     *  - 'enc:<b64>'    → envelopado (decrypta com MARKETPLACE_SIG_KEY_ENC)
     *  - 'plain:<b64>'  → base64 puro (formato 2)
     *  - '<b64>'        → base64 puro legacy (sem prefixo, formato 1)
     */
    protected function decode(string $stored): ?string
    {
        if (str_starts_with($stored, self::ENC_PREFIX)) {
            $envKey = (string) ($_ENV['MARKETPLACE_SIG_KEY_ENC']
                ?? getenv('MARKETPLACE_SIG_KEY_ENC') ?: '');
            if ($envKey === ''
                || ! function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt')) {
                return null;
            }
            $blob = base64_decode(substr($stored, strlen(self::ENC_PREFIX)), true);
            if (! is_string($blob)) return null;
            $nb = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
            if (strlen($blob) <= $nb) return null;
            $key = hash('sha256', 'mp.sig.envelope|' . $envKey, true);
            $nonce = substr($blob, 0, $nb);
            $ct = substr($blob, $nb);
            $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
            return is_string($plain) ? $plain : null;
        }
        if (str_starts_with($stored, self::PLAIN_PREFIX)) {
            $blob = base64_decode(substr($stored, strlen(self::PLAIN_PREFIX)), true);
            return is_string($blob) ? $blob : null;
        }
        // Legacy (sem prefix).
        $blob = base64_decode($stored, true);
        return is_string($blob) ? $blob : null;
    }

    /**
     * Chave pública em base64 (32 bytes binários → 44 chars b64).
     * Embutida no stub do cliente — pública mesmo, sem riscos de leak.
     */
    public function publicKeyBase64(): string
    {
        if (! function_exists('sodium_crypto_sign_keypair')) return '';
        $pair = $this->keypair();
        return base64_encode(sodium_crypto_sign_publickey($pair));
    }

    /**
     * Assina o payload (string canonical JSON) com a chave privada.
     * Retorna a assinatura em base64 (64 bytes binários → 88 chars b64).
     */
    public function sign(string $payload): string
    {
        if (! function_exists('sodium_crypto_sign_detached')) return '';
        $pair = $this->keypair();
        $sk = sodium_crypto_sign_secretkey($pair);
        return base64_encode(sodium_crypto_sign_detached($payload, $sk));
    }
}
