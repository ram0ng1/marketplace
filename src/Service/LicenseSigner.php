<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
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
 * Sem `marketplace_key`, a classe o provisiona automaticamente: gera um
 * segredo aleatório de 32 bytes e o grava em config.php (mesmo formato do
 * instalador do Flarum, via escrita atômica). Só recai no modo legado fraco
 * (derivação determinística da URL pública + base path, com aviso) quando
 * config.php não pode ser escrito — ou contém valores não-escalares
 * (closures/objetos) que `var_export()` não consegue reescrever sem
 * corromper o arquivo — aí o operador deve definir a chave à mão.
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

    /** Memoiza a resolução do segredo dedicado (inclui o provisionamento). */
    private bool $secretResolved = false;
    private ?string $resolvedSecret = null;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected Config $config,
        protected LoggerInterface $logger,
        protected Paths $paths,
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

        if ($this->resolveDedicatedSecret() === null && !$this->weakKeyWarned) {
            $this->weakKeyWarned = true;
            $this->logger->warning(
                'LicenseSigner: config.php não é gravável e `marketplace_key` está ausente — '
                .'chave de envelope derivada da URL pública do fórum (modo legado fraco). '
                .'Defina `marketplace_key` à mão em config.php com um segredo aleatório de alta '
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
     * Resolve o segredo de envelope dedicado, provisionando-o em config.php
     * na primeira chamada se estiver ausente. Memoizado por instância para
     * que o provisionamento ocorra no máximo uma vez por requisição.
     */
    protected function resolveDedicatedSecret(): ?string
    {
        if ($this->secretResolved) {
            return $this->resolvedSecret;
        }
        $this->secretResolved = true;

        $secret = $this->dedicatedSecret();
        if ($secret === null) {
            $secret = $this->provisionDedicatedSecret();
        }

        return $this->resolvedSecret = $secret;
    }

    /**
     * Gera um segredo aleatório de 32 bytes e o grava como `marketplace_key`
     * em config.php — fechando a brecha do modo legado sem ação do operador.
     *
     * A escrita é serializada por `flock(LOCK_EX)` e o arquivo é relido sob o
     * lock (com opcache invalidado) para que requisições concorrentes
     * convirjam para um único valor. A gravação em si usa arquivo temporário
     * + `rename` atômico, de modo que um leitor concorrente (boot normal do
     * Flarum) nunca enxergue config.php truncado.
     *
     * Devolve o segredo provisionado, ou `null` quando config.php não pode
     * ser escrito — caso em que o caller degrada para o modo legado.
     */
    protected function provisionDedicatedSecret(): ?string
    {
        // Opt-out: operadores que não querem que o marketplace escreva em
        // config.php em runtime definem `marketplace_key_autoprovision => false`
        // em config.php e gerenciam `marketplace_key` à mão. Ausente (default)
        // mantém o auto-provisionamento sem ação do operador. Ver README.
        if (! (bool) ($this->config['marketplace_key_autoprovision'] ?? true)) {
            return null;
        }

        $configFile = rtrim($this->paths->base, "/\\").DIRECTORY_SEPARATOR.'config.php';
        if (! is_file($configFile) || ! is_writable($configFile)) {
            return null;
        }

        $fp = @fopen($configFile, 'r+');
        if ($fp === false) {
            return null;
        }

        $tmpFile = null;
        try {
            if (! flock($fp, LOCK_EX)) {
                return null;
            }

            // Relê o arquivo já sob o lock: outra requisição pode ter
            // provisionado a chave na janela entre o check inicial e a
            // aquisição do lock. Invalida o opcache para enxergar os bytes
            // atuais em disco mesmo com `validate_timestamps=0`.
            if (function_exists('opcache_invalidate')) {
                @opcache_invalidate($configFile, true);
            }
            $current = include $configFile;
            if (! is_array($current) || ! isset($current['url'])) {
                return null;
            }
            $existing = $current[self::CONFIG_KEY] ?? null;
            if (is_string($existing) && $existing !== '') {
                return $existing;
            }

            // var_export() só round-trips escalares, `null` e arrays deles.
            // Se o host (ou outra extensão) gravou closures, objetos ou
            // recursos em config.php, reescrever o arquivo produziria PHP
            // inválido ou perderia entradas — quebrando todo o boot do
            // Flarum na próxima requisição. Aborta o auto-provisionamento
            // nesse caso: o operador define `marketplace_key` à mão e a
            // classe segue no modo legado, sem tocar em config.php.
            if (! $this->configIsRoundTripSafe($current)) {
                $this->logger->warning(
                    'LicenseSigner: config.php contém valores não-escalares '
                    .'(closures/objetos/recursos) que não sobrevivem a '
                    .'var_export() — auto-provisionamento de `marketplace_key` '
                    .'abortado para não corromper config.php. Defina '
                    .'`marketplace_key` manualmente em config.php com um '
                    .'segredo aleatório de alta entropia.'
                );
                return null;
            }

            $secret = base64_encode(random_bytes(32));
            $current[self::CONFIG_KEY] = $secret;
            // §54-allowed: reescrever config.php exige funções nativas
            // (var_export + escrita atômica via tmp + rename); a abstração
            // de filesystem do Laravel não cobre este arquivo de bootstrap.
            $serialized = '<?php return '.var_export($current, true).';'.PHP_EOL;

            $tmpFile = $configFile.'.mp-'.bin2hex(random_bytes(6)).'.tmp';
            if (file_put_contents($tmpFile, $serialized) !== strlen($serialized)) {
                return null;
            }
            $perms = @fileperms($configFile);
            if ($perms !== false) {
                @chmod($tmpFile, $perms & 0777);
            }
            if (! @rename($tmpFile, $configFile)) {
                return null;
            }
            $tmpFile = null;

            if (function_exists('opcache_invalidate')) {
                @opcache_invalidate($configFile, true);
            }
            $this->logger->info(
                'LicenseSigner: `marketplace_key` ausente — segredo de envelope de '
                .'alta entropia gerado e gravado em config.php automaticamente.'
            );

            return $secret;
        } catch (\Throwable $e) {
            $this->logger->warning(
                'LicenseSigner: falha ao provisionar `marketplace_key` em config.php: '.$e->getMessage()
            );
            return null;
        } finally {
            if ($tmpFile !== null) {
                @unlink($tmpFile);
            }
            flock($fp, LOCK_UN);
            fclose($fp);
        }
    }

    /**
     * Verifica recursivamente que todo o array de configuração só contém
     * valores que sobrevivem a um round-trip por `var_export()`: escalares
     * (string/int/float/bool), `null` e arrays aninhados deles. Closures,
     * objetos e recursos fazem `var_export()` gerar PHP não-executável (ou,
     * no caso de closures, lançar) — então a presença de qualquer um deles
     * impede a reescrita atômica de config.php.
     */
    private function configIsRoundTripSafe(array $config): bool
    {
        foreach ($config as $value) {
            if (is_array($value)) {
                if (! $this->configIsRoundTripSafe($value)) {
                    return false;
                }
                continue;
            }
            if ($value !== null && ! is_scalar($value)) {
                return false;
            }
        }
        return true;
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
        $secret = $this->resolveDedicatedSecret();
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
