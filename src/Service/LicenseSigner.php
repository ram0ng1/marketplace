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
 * com HKDF-SHA256 a partir de `marketplace_key` em config.php — um segredo de
 * alta entropia que vive fora da tabela `settings`, de modo que ler
 * `marketplace.sig_keypair_b64` não basta para recuperar a chave secreta.
 *
 * Sem `marketplace_key`, cai num modo legado fraco (derivação determinística
 * da URL pública + base path) que emite um aviso — o operador deve definir
 * `marketplace_key` para fechar a brecha.
 *
 * Blobs cifrados por versões antigas — ou plaintext — continuam sendo lidos
 * via chaves de envelope candidatas e reescritos sob a chave forte no
 * primeiro decode bem-sucedido.
 */
class LicenseSigner
{
    private const PLAIN_PREFIX = 'plain:';
    private const ENC_PREFIX   = 'enc:';

    /** Entrada de config.php que guarda o segredo de envelope de alta entropia. */
    public const CONFIG_KEY = 'marketplace_key';

    /** Sinaliza que o blob lido foi decifrado por uma chave de envelope legada. */
    private bool $needsReEncrypt = false;

    /** Garante um único aviso de chave fraca por requisição. */
    private bool $weakKeyWarned = false;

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
            $this->needsReEncrypt = false;
            $bin = $this->decode($stored);
            if (is_string($bin) && strlen($bin) === SODIUM_CRYPTO_SIGN_KEYPAIRBYTES) {
                if (!str_starts_with($stored, self::ENC_PREFIX) || $this->needsReEncrypt) {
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

        if ($this->dedicatedSecret() === null && !$this->weakKeyWarned) {
            $this->weakKeyWarned = true;
            $this->logger->warning(
                'LicenseSigner: chave de envelope derivada da URL pública do fórum (modo legado). '
                .'Defina `marketplace_key` em config.php com um segredo aleatório de alta '
                .'entropia para proteger o par Ed25519 contra extração via tabela settings.'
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
            $nonce = substr($blob, 0, $nb);
            $ct    = substr($blob, $nb);
            foreach ($this->envelopeKeys() as $i => $key) {
                $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
                if (is_string($plain)) {
                    // Decifrado por uma chave candidata legada: sinaliza para
                    // keypair() reescrever o blob sob a chave forte atual.
                    if ($i > 0) {
                        $this->needsReEncrypt = true;
                    }
                    return $plain;
                }
            }
            return null;
        }
        if (str_starts_with($stored, self::PLAIN_PREFIX)) {
            $blob = base64_decode(substr($stored, strlen(self::PLAIN_PREFIX)), true);
            return is_string($blob) ? $blob : null;
        }
        $blob = base64_decode($stored, true);
        return is_string($blob) ? $blob : null;
    }

    /**
     * Segredo de alta entropia para derivar a chave de envelope. Lido de
     * `marketplace_key` em config.php. Devolve `null` quando ausente — o
     * caller cai no modo legado.
     */
    protected function dedicatedSecret(): ?string
    {
        $val = $this->config[self::CONFIG_KEY] ?? null;
        return (is_string($val) && $val !== '') ? $val : null;
    }

    /**
     * Diagnóstico para o painel admin: se a primitiva AEAD existe, se
     * `marketplace_key` está presente em config.php (modo forte vs. legado).
     *
     * @return array{aead_available:bool, key_present:bool, mode:string, config_key:string, healthy:bool}
     */
    public function status(): array
    {
        $aead = function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
        $keyPresent = $this->dedicatedSecret() !== null;

        return [
            'aead_available' => $aead,
            'key_present'    => $keyPresent,
            'mode'           => $keyPresent ? 'strong' : 'legacy',
            'config_key'     => self::CONFIG_KEY,
            'healthy'        => $aead && $keyPresent,
        ];
    }

    /**
     * Chave de envelope de 32 bytes. Preferencialmente HKDF-SHA256 sobre
     * `marketplace_key`; sem ele, derivação legada (URL/base path).
     */
    protected function envelopeKey(): string
    {
        $secret = $this->dedicatedSecret();
        if ($secret !== null) {
            return hash_hkdf('sha256', $secret, 32, 'mp.sig.envelope');
        }

        $legacy = $this->legacyEnvelopeKey();
        if ($legacy === null) {
            throw new RuntimeException(
                'LicenseSigner: defina `marketplace_key` em config.php '
                .'ou garanta `url`/`paths.base` para derivar a chave de envelope.'
            );
        }
        return $legacy;
    }

    /**
     * Derivação legada da chave de envelope (SHA-256 da URL + base path).
     * Mantida só como candidata de decifração para migrar blobs antigos de
     * forma transparente. Devolve `null` quando não há `url` nem `paths.base`.
     */
    protected function legacyEnvelopeKey(): ?string
    {
        $url  = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');
        if ($url === '' && $path === '') {
            return null;
        }
        return hash('sha256', 'mp.sig.envelope|'.$url.'|'.$path, true);
    }

    /**
     * Chaves de envelope candidatas para decifração, em ordem de preferência:
     * a chave forte atual primeiro, seguida da derivação legada (se houver).
     *
     * @return list<string>
     */
    protected function envelopeKeys(): array
    {
        $keys   = [$this->envelopeKey()];
        $legacy = $this->legacyEnvelopeKey();
        if ($legacy !== null && !in_array($legacy, $keys, true)) {
            $keys[] = $legacy;
        }
        return $keys;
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
