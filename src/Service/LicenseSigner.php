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
 * em settings (`marketplace.sig_keypair_b64`). A chave pública é
 * extraída e injetada no stub do cliente via `{{SIGNATURE_PUBLIC_KEY}}`
 * — o cliente pode ler a pública (não há segredo nela), mas só o
 * servidor consegue ASSINAR.
 */
class LicenseSigner
{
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
            $bin = base64_decode($stored, true);
            if (is_string($bin) && strlen($bin) === SODIUM_CRYPTO_SIGN_KEYPAIRBYTES) {
                return $bin;
            }
        }
        // Primeira chamada: gera + persiste
        $pair = sodium_crypto_sign_keypair();
        $this->settings->set('marketplace.sig_keypair_b64', base64_encode($pair));
        return $pair;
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
