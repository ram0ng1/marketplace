<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;
use RuntimeException;

/**
 * Assina as respostas de `/license/check` com Ed25519.
 *
 * O par de chaves é gerado na primeira chamada e persistido em settings
 * envelope-encrypted com XChaCha20-Poly1305. A chave de envelope é derivada
 * deterministicamente da `Flarum\Foundation\Config` da instalação (URL e
 * paths.base) — sem env vars, sem configuração adicional.
 *
 * Blobs plaintext de versões antigas continuam sendo lidos e reescritos no
 * formato envelopado no primeiro decode.
 */
class LicenseSigner
{
    private const PLAIN_PREFIX = 'plain:';
    private const ENC_PREFIX   = 'enc:';

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected LoggerInterface $logger,
    ) {
    }

    /**
     * Devolve o par Ed25519 de 64 bytes, gerando-o na primeira chamada.
     */
    protected function keypair(): string
    {
        $stored = (string) $this->settings->get('marketplace.sig_keypair_b64');
        if ($stored !== '') {
            $bin = $this->decode($stored);
            if (is_string($bin) && strlen($bin) === SODIUM_CRYPTO_SIGN_KEYPAIRBYTES) {
                if (!str_starts_with($stored, self::ENC_PREFIX)) {
                    $this->settings->set('marketplace.sig_keypair_b64', $this->encode($bin));
                }
                return $bin;
            }
        }
        $pair = sodium_crypto_sign_keypair();
        $this->settings->set('marketplace.sig_keypair_b64', $this->encode($pair));
        return $pair;
    }

    /**
     * Cifra o par com envelope AEAD. Recusa persistir quando o host não
     * suporta a primitiva — fallback plaintext é exatamente o bug evitado.
     */
    protected function encode(string $binary): string
    {
        if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) {
            throw new RuntimeException(
                'libsodium XChaCha20-Poly1305 é necessário para persistir o par Ed25519. '
                .'Habilite ext-sodium com suporte completo a AEAD.'
            );
        }

        $key   = $this->envelopeKey();
        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $ct    = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($binary, '', $nonce, $key);
        return self::ENC_PREFIX.base64_encode($nonce.$ct);
    }

    protected function decode(string $stored): ?string
    {
        if (str_starts_with($stored, self::ENC_PREFIX)) {
            if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt')) {
                $this->logger->error('LicenseSigner: AEAD-encrypted keypair found but libsodium AEAD is unavailable.');
                return null;
            }
            $blob = base64_decode(substr($stored, strlen(self::ENC_PREFIX)), true);
            if (!is_string($blob)) {
                return null;
            }
            $nb = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
            if (strlen($blob) <= $nb) {
                return null;
            }
            $key   = $this->envelopeKey();
            $nonce = substr($blob, 0, $nb);
            $ct    = substr($blob, $nb);
            $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
            return is_string($plain) ? $plain : null;
        }
        if (str_starts_with($stored, self::PLAIN_PREFIX)) {
            $blob = base64_decode(substr($stored, strlen(self::PLAIN_PREFIX)), true);
            return is_string($blob) ? $blob : null;
        }
        $blob = base64_decode($stored, true);
        return is_string($blob) ? $blob : null;
    }

    /**
     * Deriva uma chave estável de 32 bytes a partir da URL e do base path
     * da instalação.
     */
    protected function envelopeKey(): string
    {
        $url  = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');
        if ($url === '' && $path === '') {
            throw new RuntimeException(
                'LicenseSigner: config.php precisa definir `url` (e opcionalmente `paths.base`) '
                .'para que a chave de envelope possa ser derivada deterministicamente.'
            );
        }
        return hash('sha256', 'mp.sig.envelope|'.$url.'|'.$path, true);
    }

    public function publicKeyBase64(): string
    {
        if (!function_exists('sodium_crypto_sign_keypair')) {
            return '';
        }
        return base64_encode(sodium_crypto_sign_publickey($this->keypair()));
    }

    public function sign(string $payload): string
    {
        if (!function_exists('sodium_crypto_sign_detached')) {
            return '';
        }
        $sk = sodium_crypto_sign_secretkey($this->keypair());
        return base64_encode(sodium_crypto_sign_detached($payload, $sk));
    }
}
