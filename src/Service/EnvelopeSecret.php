<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Psr\Log\LoggerInterface;

/**
 * Serviço compartilhado que resolve o segredo de envelope de alta entropia
 * (`marketplace_key` em config.php) e deriva chaves simétricas de 32 bytes a
 * partir dele. Centraliza o auto-provisionamento — antes duplicado em cada
 * cifra — para que TODO segredo em repouso (par Ed25519, tokens OAuth, vídeos,
 * secrets HMAC) use a mesma chave forte quando disponível, e nunca degrade
 * silenciosamente para uma derivação da URL pública.
 *
 * Sem `marketplace_key`, a classe o provisiona automaticamente: gera um
 * segredo aleatório de 32 bytes e o grava em config.php (escrita atômica via
 * flock + tmp + rename, com opcache invalidado). Só recai no modo legado fraco
 * (derivação determinística da URL + base path, com um único aviso por
 * requisição) quando config.php não pode ser escrito — ou contém valores
 * não-escalares que `var_export()` não reescreve sem corromper o arquivo.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}
 * para que o aviso de chave fraca e o provisionamento ocorram no máximo uma
 * vez por requisição, compartilhados entre todos os consumidores.
 */
class EnvelopeSecret
{
    /** Entrada de config.php que guarda o segredo de envelope de alta entropia. */
    public const CONFIG_KEY = 'marketplace_key';

    /** Prefixo de segredos de settings selados por {@see sealSettingsSecret()}. */
    public const ENC_PREFIX = 'enc:';

    /** Domínio HKDF da chave que sela segredos HMAC na tabela settings. */
    protected const SETTINGS_SECRET_INFO = 'mp.settings-secret.key';

    /** Garante um único aviso de chave fraca por requisição. */
    private bool $weakKeyWarned = false;

    /** Garante um único aviso de plaintext de settings por requisição. */
    private bool $settingsPlaintextWarned = false;

    /** Memoiza a resolução do segredo dedicado (inclui o provisionamento). */
    private bool $secretResolved = false;
    private ?string $resolvedSecret = null;

    public function __construct(
        protected Config $config,
        protected LoggerInterface $logger,
        protected Paths $paths,
    ) {
    }

    /**
     * Chave de 32 bytes derivada para o domínio $info. Preferencialmente
     * HKDF-SHA256 sobre `marketplace_key` (provisionando-o se ausente); sem
     * ele, emite o aviso de chave fraca uma vez e cai na derivação legada.
     */
    public function deriveKey(string $info): string
    {
        $secret = $this->resolveDedicatedSecret();
        if ($secret !== null) {
            return hash_hkdf('sha256', $secret, 32, $info);
        }

        if (! $this->weakKeyWarned) {
            $this->weakKeyWarned = true;
            $this->logger->warning(
                'EnvelopeSecret: `marketplace_key` ausente em config.php e o arquivo '
                .'não é gravável — chave de envelope derivada da URL pública do fórum '
                .'(modo legado fraco). Defina `marketplace_key` à mão em config.php com '
                .'um segredo aleatório de alta entropia (ex.: base64 de 32 bytes) para '
                .'proteger os segredos em repouso contra extração via tabela settings.'
            );
        }

        return $this->legacyKey($info);
    }

    /**
     * Derivação legada da chave (SHA-256 de $info + URL + base path). Exposta
     * como candidata de decifração para migrar blobs antigos de forma
     * transparente, mesmo quando a chave forte já está disponível.
     */
    public function legacyKey(string $info): string
    {
        $url  = (string) ($this->config['url'] ?? '');
        $path = (string) ($this->config['paths']['base'] ?? '');
        return hash('sha256', $info.'|'.$url.'|'.$path, true);
    }

    /**
     * Indica se `marketplace_key` está presente em config.php (modo forte).
     * Não provisiona — reflete o estado atual do arquivo, para diagnóstico.
     */
    public function hasStrongKey(): bool
    {
        return $this->dedicatedSecret() !== null;
    }

    /**
     * Indica se há um segredo de alta entropia para cifrar material NOVO,
     * provisionando `marketplace_key` se preciso. `false` significa que só
     * resta a derivação legada da URL pública — quem guarda chave privada deve
     * recusar gravar em vez de cifrar sob ela.
     */
    public function canProtectNewSecrets(): bool
    {
        return $this->resolveDedicatedSecret() !== null;
    }

    protected function aeadAvailable(): bool
    {
        return function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')
            && function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt');
    }

    /**
     * Sela um segredo HMAC de configuração para armazenamento na tabela
     * settings, no formato `enc:<base64(nonce||ct)>` (XChaCha20-Poly1305,
     * chave HKDF de `marketplace_key`). Devolve `null` — com um único aviso —
     * quando a primitiva AEAD é indisponível, de modo que o caller mantenha
     * texto plano em vez de quebrar a assinatura.
     */
    public function sealSettingsSecret(string $plain): ?string
    {
        if (! $this->aeadAvailable()) {
            if (! $this->settingsPlaintextWarned) {
                $this->settingsPlaintextWarned = true;
                $this->logger->warning(
                    '[marketplace] libsodium AEAD ausente — segredo HMAC de settings '
                    .'gravado em texto plano. Habilite ext-sodium com suporte a AEAD '
                    .'para cifrá-lo em repouso.'
                );
            }
            return null;
        }

        $key   = $this->deriveKey(self::SETTINGS_SECRET_INFO);
        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $ct    = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain, '', $nonce, $key);
        return self::ENC_PREFIX.base64_encode($nonce.$ct);
    }

    /**
     * Abre um segredo selado por {@see sealSettingsSecret()}. Devolve `null`
     * quando o valor não tem o prefixo `enc:`, a AEAD é indisponível, ou a
     * decifração falha. Tenta a chave forte e a legada como candidatas para
     * cobrir segredos selados antes do provisionamento de `marketplace_key`.
     */
    public function openSettingsSecret(string $stored): ?string
    {
        if (! str_starts_with($stored, self::ENC_PREFIX) || ! $this->aeadAvailable()) {
            return null;
        }
        $blob = base64_decode(substr($stored, strlen(self::ENC_PREFIX)), true);
        if (! is_string($blob)) {
            return null;
        }
        $nb = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
        if (strlen($blob) <= $nb) {
            return null;
        }
        $nonce = substr($blob, 0, $nb);
        $ct    = substr($blob, $nb);
        foreach ($this->settingsSecretKeys() as $key) {
            $plain = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt($ct, '', $nonce, $key);
            if (is_string($plain)) {
                return $plain;
            }
        }
        return null;
    }

    /**
     * Chaves candidatas para abrir segredos de settings: a forte atual e a
     * derivação legada.
     *
     * @return list<string>
     */
    private function settingsSecretKeys(): array
    {
        $keys   = [$this->deriveKey(self::SETTINGS_SECRET_INFO)];
        $legacy = $this->legacyKey(self::SETTINGS_SECRET_INFO);
        if (! in_array($legacy, $keys, true)) {
            $keys[] = $legacy;
        }
        return $keys;
    }

    /**
     * Segredo de alta entropia lido de `marketplace_key` em config.php.
     * Devolve `null` quando ausente — sem provisionar.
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
    public function resolveDedicatedSecret(): ?string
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
                    'EnvelopeSecret: config.php contém valores não-escalares '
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
                'EnvelopeSecret: `marketplace_key` ausente — segredo de envelope de '
                .'alta entropia gerado e gravado em config.php automaticamente.'
            );

            return $secret;
        } catch (\Throwable $e) {
            $this->logger->warning(
                'EnvelopeSecret: falha ao provisionar `marketplace_key` em config.php: '.$e->getMessage()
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
     *
     * @param array<array-key, mixed> $config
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
}
