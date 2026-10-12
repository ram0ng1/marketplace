<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Log\LoggerInterface;
use RuntimeException;

/**
 * Assina as respostas de `/license/check` com Ed25519.
 *
 * O par de chaves é gerado na primeira chamada e persistido em settings
 * envelope-encrypted com XChaCha20-Poly1305. A chave de envelope é derivada
 * por {@see EnvelopeSecret} com HKDF-SHA256 a partir de `marketplace_key` em
 * config.php — um segredo de alta entropia que vive fora da tabela `settings`,
 * de modo que ler `marketplace.sig_keypair_b64` não basta para recuperar a
 * chave secreta.
 *
 * Sem `marketplace_key`, o {@see EnvelopeSecret} o provisiona automaticamente
 * em config.php. Só recai no modo legado fraco (derivação determinística da
 * URL pública + base path, com aviso) quando config.php não pode ser escrito —
 * e nesse modo NÃO gera par novo: um par já existente continua legível (trocar
 * a chave invalidaria toda licença vendida), mas uma chave privada nova nunca
 * é gravada sob uma chave de envelope derivável de informação pública.
 *
 * Blobs cifrados por versões antigas — ou plaintext — continuam sendo lidos
 * via chaves de envelope candidatas e reescritos sob a chave forte no
 * primeiro decode bem-sucedido.
 */
class LicenseSigner
{
    private const PLAIN_PREFIX = 'plain:';
    private const ENC_PREFIX   = 'enc:';

    /** Domínio HKDF/legado da chave de envelope do par Ed25519. */
    private const ENVELOPE_INFO = 'mp.sig.envelope';

    /** Entrada de config.php que guarda o segredo de envelope de alta entropia. */
    public const CONFIG_KEY = EnvelopeSecret::CONFIG_KEY;

    /** Mensagem da exceção quando só resta a chave de envelope fraca para um par novo. */
    public const WEAK_ENVELOPE_ERROR = 'signing_key_unavailable';

    /** Sinaliza que o blob lido foi decifrado por uma chave de envelope legada. */
    private bool $needsReEncrypt = false;

    /** Garante um único erro de "par recusado" por requisição. */
    private bool $weakMintLogged = false;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected EnvelopeSecret $envelope,
        protected LoggerInterface $logger,
    ) {
    }

    /**
     * Devolve o par Ed25519 de 64 bytes, gerando-o na primeira chamada.
     *
     * @throws SecureStorageUnavailableException quando não há par e só resta a
     *         chave de envelope fraca para proteger um novo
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
        $this->assertCanMintKeypair();
        $pair = sodium_crypto_sign_keypair();
        $this->settings->set('marketplace.sig_keypair_b64', $this->encode($pair));
        return $pair;
    }

    /**
     * Recusa gerar um par NOVO sob a chave de envelope legada: a chave privada
     * ficaria na tabela settings protegida por um valor derivável da URL
     * pública, e quem lesse a linha poderia forjar respostas de licença.
     *
     * @throws SecureStorageUnavailableException
     */
    protected function assertCanMintKeypair(): void
    {
        if ($this->envelope->canProtectNewSecrets()) {
            return;
        }
        if (!$this->weakMintLogged) {
            $this->weakMintLogged = true;
            $this->logger->error(
                '[marketplace] par de assinatura de licenças NÃO gerado: `marketplace_key` '
                .'ausente em config.php e impossível de provisionar (arquivo não gravável '
                .'ou auto-provisionamento desligado). Defina `marketplace_key` em config.php '
                .'com um segredo aleatório de alta entropia (ex.: base64 de 32 bytes); até '
                .'lá as respostas de licença saem sem assinatura e o upload de produtos '
                .'licenciados falha.'
            );
        }
        throw new SecureStorageUnavailableException(self::WEAK_ENVELOPE_ERROR);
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
     * Diagnóstico para o painel admin: se a primitiva AEAD existe, se
     * `marketplace_key` está presente em config.php (modo forte vs. legado).
     *
     * @return array{aead_available:bool, key_present:bool, mode:string, config_key:string, healthy:bool}
     */
    public function status(): array
    {
        $aead = function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
        $keyPresent = $this->envelope->hasStrongKey();

        return [
            'aead_available' => $aead,
            'key_present'    => $keyPresent,
            'mode'           => $keyPresent ? 'strong' : 'legacy',
            'config_key'     => self::CONFIG_KEY,
            'healthy'        => $aead && $keyPresent,
        ];
    }

    /**
     * Chave de envelope de 32 bytes do par Ed25519, derivada por
     * {@see EnvelopeSecret::deriveKey()} (HKDF forte ou legado com aviso).
     */
    protected function envelopeKey(): string
    {
        return $this->envelope->deriveKey(self::ENVELOPE_INFO);
    }

    /**
     * Chaves de envelope candidatas para decifração, em ordem de preferência:
     * a chave forte atual primeiro, seguida da derivação legada. Migra blobs
     * antigos de forma transparente quando a chave forte já está disponível.
     *
     * @return list<string>
     */
    protected function envelopeKeys(): array
    {
        $keys   = [$this->envelope->deriveKey(self::ENVELOPE_INFO)];
        $legacy = $this->envelope->legacyKey(self::ENVELOPE_INFO);
        if (!in_array($legacy, $keys, true)) {
            $keys[] = $legacy;
        }
        return $keys;
    }

    /**
     * Chave pública embutida no stub de licença do pacote. Propaga a recusa de
     * {@see keypair()}: um stub sem chave pública nunca validaria, então é
     * melhor o upload falhar do que publicar um pacote inverificável.
     *
     * @throws SecureStorageUnavailableException
     */
    public function publicKeyBase64(): string
    {
        if (!function_exists('sodium_crypto_sign_keypair')) {
            return '';
        }
        return base64_encode(sodium_crypto_sign_publickey($this->keypair()));
    }

    /**
     * Assina o payload. Devolve '' (resposta sem assinatura, que o cliente
     * trata como inválida) quando não há como assinar — sem libsodium ou sem
     * par e sem chave de envelope forte — em vez de derrubar o endpoint
     * público de verificação com um 500.
     */
    public function sign(string $payload): string
    {
        if (!function_exists('sodium_crypto_sign_detached')) {
            return '';
        }
        try {
            $sk = sodium_crypto_sign_secretkey($this->keypair());
        } catch (SecureStorageUnavailableException) {
            return '';
        }
        return base64_encode(sodium_crypto_sign_detached($payload, $sk));
    }
}
