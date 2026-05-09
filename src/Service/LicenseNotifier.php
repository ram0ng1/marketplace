<?php

namespace Ramon\Marketplace\Service;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * Notifica (via HTTP push) o Flarum do cliente que a licença foi revogada
 * ou expirou. Dispara imediatamente — o cliente não precisa aguardar o
 * próximo ciclo de cache nem consulta periódica.
 *
 * O endpoint de destino segue a convenção:
 *   POST https://{license_domain}/api/{short_package}/license/revoke
 * onde {short_package} é a parte depois da `/` em `vendor/name`.
 *
 * Autenticação: HMAC-SHA256 com a própria license_key — só o cliente
 * (que tem a chave nas settings) consegue validar a assinatura.
 */
class LicenseNotifier
{
    public const CONNECT_TIMEOUT = 3;
    public const TIMEOUT         = 5;
    /** Tempo de bloqueio após push falhado — não tenta de novo até expirar. */
    public const FAILED_BACKOFF  = 3600;

    public function __construct(
        protected LoggerInterface $logger,
        protected CacheRepository $cache,
    ) {}

    /**
     * Último erro detalhado do push (pra debug na UI admin).
     */
    protected ?array $lastResult = null;

    public function lastResult(): ?array
    {
        return $this->lastResult;
    }

    /**
     * @param Subscription|OrderItem $record
     */
    public function notifyRevoked($record, string $reason = 'revoked'): bool
    {
        // Camada 5: usa o pool de domínios autorizados em
        // marketplace_license_domains. Fallback ao campo legacy
        // license_domain (single) se ainda houver dados antigos.
        $domain = $this->resolvePushDomain($record);
        $licenseKey  = (string) ($record->license_key    ?? '');
        $packageName = (string) ($record->product?->package_name ?? '');

        if ($domain === '' || $licenseKey === '' || $packageName === '') {
            $this->lastResult = ['ok' => false, 'error' => 'missing_data', 'domain' => $domain, 'package' => $packageName];
            return false;
        }

        if (! $this->isPushableDomain($domain)) {
            $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
            $this->logger->warning('[license-notify] refusing push to invalid hostname', $this->lastResult);
            return false;
        }

        // Backoff: se uma push pra esse mesmo (record + reason) falhou
        // recentemente, NÃO tenta de novo. Sem isso, o sync-licenses (cron
        // every minute) ficava martelando endpoints que retornam 404
        // (cliente sem o handler) e enchia o log de spam idêntico.
        $cacheKey = sprintf('mp.notify.failed.%s.%d.%s', $record->getTable(), $record->id, $reason);
        if ($this->cache->has($cacheKey)) {
            $this->lastResult = [
                'ok'    => false,
                'error' => 'backoff',
                'url'   => $this->buildUrl($domain, basename($packageName)),
                'hint'  => 'previous push failed; skipping until backoff expires',
            ];
            return false;
        }

        $shortPackage = basename($packageName);
        $url          = $this->buildUrl($domain, $shortPackage);
        $timestamp    = time();
        $signature    = hash_hmac('sha256', $packageName . '|' . $timestamp . '|' . $reason, $licenseKey);

        $payload = json_encode([
            'package'   => $packageName,
            'timestamp' => $timestamp,
            'reason'    => $reason,
            'signature' => $signature,
        ], JSON_UNESCAPED_SLASHES);

        try {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => $payload,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
                CURLOPT_TIMEOUT        => self::TIMEOUT,
                CURLOPT_SSL_VERIFYPEER => true,
                // SSRF: trava libcurl em HTTPS. Mesmo se um valor com
                // scheme exótico chegasse à URL, o curl recusa.
                CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
                CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_HTTPHEADER     => [
                    'Content-Type: application/json',
                    'Accept: application/json',
                ],
                CURLOPT_USERAGENT      => 'ramon-marketplace/1.0 license-notifier',
            ]);
            $body  = curl_exec($ch);
            $code  = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $error = curl_error($ch);
            curl_close($ch);

            $ok = is_string($body) && $code >= 200 && $code < 300;

            $this->lastResult = [
                'ok'      => $ok,
                'url'     => $url,
                'http'    => $code,
                'domain'  => $domain,
                'package' => $packageName,
                'error'   => $error !== '' ? $error : ($ok ? null : 'http_' . $code),
                'body'    => is_string($body) ? substr($body, 0, 300) : null,
            ];

            if ($ok) {
                $this->cache->forget($cacheKey);
                $this->logger->info('[license-notify] push ok', $this->lastResult);
            } else {
                // Bloqueia novas tentativas por FAILED_BACKOFF segundos.
                // Cliente que não tem o handler /license/revoke (ZIP antigo
                // sem o stub novo) só vai aceitar push depois de atualizar
                // o pacote — sem sentido marteleter a cada minuto.
                $this->cache->put($cacheKey, 1, self::FAILED_BACKOFF);
                $this->logger->info('[license-notify] push failed (backing off)', $this->lastResult);
            }
            return $ok;
        } catch (\Throwable $e) {
            $this->lastResult = ['ok' => false, 'url' => $url, 'error' => $e->getMessage(), 'domain' => $domain];
            $this->logger->warning('[license-notify] exception', $this->lastResult);
            return false;
        }
    }

    /**
     * Scheme é SEMPRE forçado pra https — caller não pode injetar
     * gopher://, file://, dict:// etc. via valor do domínio. Combinado
     * com CURLOPT_PROTOCOLS=HTTPS abaixo, fecha SSRF de scheme.
     */
    protected function buildUrl(string $domain, string $shortPackage): string
    {
        return 'https://' . rtrim($domain, '/') . '/api/' . $shortPackage . '/license/revoke';
    }

    protected function buildRecheckUrl(string $domain, string $shortPackage): string
    {
        return 'https://' . rtrim($domain, '/') . '/api/' . $shortPackage . '/license/recheck';
    }

    /**
     * Defesa em profundidade: revalida o hostname antes do curl_exec
     * mesmo quando ele veio do banco. Linhas antigas (pré-validação no
     * Guard) com `gopher://...`, `10.0.0.5`, `127.1`, etc. são rejeitadas
     * silenciosamente em vez de virarem requisição SSRF.
     */
    protected function isPushableDomain(string $domain): bool
    {
        return LicenseDomainGuard::isValidHostname(strtolower(trim($domain)));
    }

    /**
     * Resolve UM domínio pra push:
     *  - Se há domínios em marketplace_license_domains (Camada 5), pega
     *    o mais recentemente visto (last_seen_at) que NÃO esteja blocked.
     *  - Fallback ao campo legacy `license_domain` (compat com dados
     *    pré-Camada 5).
     */
    protected function resolvePushDomain($record): string
    {
        $key = (string) ($record->license_key ?? '');
        if ($key !== '') {
            $domain = LicenseDomain::where('license_key', $key)
                ->where('blocked', false)
                ->orderByDesc('last_seen_at')
                ->value('domain');
            if ($domain) return (string) $domain;
        }
        return (string) ($record->license_domain ?? '');
    }

    /**
     * Push de RECHECK pra todos os domínios autorizados — força o cliente
     * a apagar cache local + fazer callRemote() imediato. Resultado: a
     * telemetria do servidor é atualizada AGORA, sem esperar o TTL natural
     * de 24h (cliente bem comportado faz só 1 chamada/dia).
     *
     * Mesmo HMAC do revoke. Cliente recebe → apaga cache → chama remoto →
     * registra telemetria fresca.
     *
     * @param Subscription|OrderItem $record
     * @return int número de pushes bem-sucedidos
     */
    public function notifyRecheckAll($record, string $reason = 'recheck'): int
    {
        $key = (string) ($record->license_key ?? '');
        if ($key === '') return 0;

        $packageName = (string) ($record->product?->package_name ?? '');
        if ($packageName === '') return 0;

        $domains = LicenseDomain::where('license_key', $key)
            ->where('blocked', false)
            ->pluck('domain')
            ->all();
        if (empty($domains) && ! empty($record->license_domain)) {
            $domains = [(string) $record->license_domain];
        }

        $okCount = 0;
        $shortPackage = basename($packageName);
        $timestamp = time();
        $signature = hash_hmac('sha256', $packageName . '|' . $timestamp . '|' . $reason, $key);
        $payload = json_encode([
            'package'   => $packageName,
            'timestamp' => $timestamp,
            'reason'    => $reason,
            'signature' => $signature,
        ], JSON_UNESCAPED_SLASHES);

        foreach (array_unique($domains) as $domain) {
            if (! $this->isPushableDomain((string) $domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
            $url = $this->buildRecheckUrl((string) $domain, $shortPackage);
            try {
                $ch = curl_init($url);
                curl_setopt_array($ch, [
                    CURLOPT_POST           => true,
                    CURLOPT_POSTFIELDS     => $payload,
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
                    // Recheck dispara callRemote SÍNCRONO no cliente — pode
                    // demorar mais que revoke. Aumentamos o timeout.
                    CURLOPT_TIMEOUT        => self::TIMEOUT + 5,
                    CURLOPT_SSL_VERIFYPEER => true,
                    CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
                    CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
                    CURLOPT_FOLLOWLOCATION => false,
                    CURLOPT_HTTPHEADER     => [
                        'Content-Type: application/json',
                        'Accept: application/json',
                    ],
                    CURLOPT_USERAGENT      => 'ramon-marketplace/1.0 license-recheck',
                ]);
                $body = curl_exec($ch);
                $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                $ok = is_string($body) && $code >= 200 && $code < 300;
                if ($ok) {
                    $okCount++;
                    $this->lastResult = ['ok' => true, 'url' => $url, 'http' => $code, 'domain' => $domain, 'package' => $packageName];
                } else {
                    $this->lastResult = ['ok' => false, 'url' => $url, 'http' => $code, 'domain' => $domain, 'package' => $packageName, 'error' => 'http_' . $code];
                }
            } catch (\Throwable $e) {
                $this->lastResult = ['ok' => false, 'url' => $url, 'domain' => $domain, 'package' => $packageName, 'error' => $e->getMessage()];
            }
        }
        return $okCount;
    }

    /**
     * Camada 5 — push pra TODOS os domínios autorizados.
     * Cada cliente que ativou em multiple servers (até `license_max_domains`)
     * recebe o aviso. Retorna número de pushes bem-sucedidos.
     *
     * @param Subscription|OrderItem $record
     */
    public function notifyRevokedAll($record, string $reason = 'revoked'): int
    {
        $key = (string) ($record->license_key ?? '');
        if ($key === '') return 0;

        $packageName = (string) ($record->product?->package_name ?? '');
        if ($packageName === '') return 0;

        $licenseKey = $key;
        $domains = LicenseDomain::where('license_key', $key)
            ->where('blocked', false)
            ->pluck('domain')
            ->all();

        // Fallback: se tabela nova ainda vazia (dados legados), usa o
        // campo single license_domain.
        if (empty($domains) && ! empty($record->license_domain)) {
            $domains = [(string) $record->license_domain];
        }

        $okCount = 0;
        foreach (array_unique($domains) as $domain) {
            if (! $this->isPushableDomain((string) $domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
            // Reusa a lógica única do notifyRevoked passando um "shadow record"
            // com o domínio sobrescrito. Mais simples: chama curl direto aqui
            // pra evitar reescrever o método inteiro.
            $shortPackage = basename($packageName);
            $url          = $this->buildUrl((string) $domain, $shortPackage);
            $timestamp    = time();
            $signature    = hash_hmac('sha256', $packageName . '|' . $timestamp . '|' . $reason, $licenseKey);

            $payload = json_encode([
                'package'   => $packageName,
                'timestamp' => $timestamp,
                'reason'    => $reason,
                'signature' => $signature,
            ], JSON_UNESCAPED_SLASHES);

            try {
                $ch = curl_init($url);
                curl_setopt_array($ch, [
                    CURLOPT_POST           => true,
                    CURLOPT_POSTFIELDS     => $payload,
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
                    CURLOPT_TIMEOUT        => self::TIMEOUT,
                    CURLOPT_SSL_VERIFYPEER => true,
                    CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
                    CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
                    CURLOPT_FOLLOWLOCATION => false,
                    CURLOPT_HTTPHEADER     => [
                        'Content-Type: application/json',
                        'Accept: application/json',
                    ],
                    CURLOPT_USERAGENT      => 'ramon-marketplace/1.0 license-notifier',
                ]);
                $body = curl_exec($ch);
                $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                $ok = is_string($body) && $code >= 200 && $code < 300;
                if ($ok) {
                    $okCount++;
                    $this->lastResult = ['ok' => true, 'url' => $url, 'http' => $code, 'domain' => $domain, 'package' => $packageName];
                } else {
                    $this->lastResult = ['ok' => false, 'url' => $url, 'http' => $code, 'domain' => $domain, 'package' => $packageName, 'error' => 'http_' . $code];
                }
            } catch (\Throwable $e) {
                $this->lastResult = ['ok' => false, 'url' => $url, 'domain' => $domain, 'package' => $packageName, 'error' => $e->getMessage()];
            }
        }
        return $okCount;
    }
}
