<?php

namespace Ramon\Marketplace\Service;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\LicenseDomain;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

class LicenseNotifier
{
    public const CONNECT_TIMEOUT = 3;
    public const TIMEOUT         = 5;
    public const FAILED_BACKOFF  = 3600;

    public function __construct(
        protected LoggerInterface $logger,
        protected CacheRepository $cache,
    ) {}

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

    protected function buildUrl(string $domain, string $shortPackage): string
    {
        return 'https://' . rtrim($domain, '/') . '/api/' . $shortPackage . '/license/revoke';
    }

    protected function buildRecheckUrl(string $domain, string $shortPackage): string
    {
        return 'https://' . rtrim($domain, '/') . '/api/' . $shortPackage . '/license/recheck';
    }

    protected function isPushableDomain(string $domain): bool
    {
        return LicenseDomainGuard::isValidHostname(strtolower(trim($domain)));
    }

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
     * a apagar cache local + fazer callRemote() imediato. Resultado: a
     *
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

        if (empty($domains) && ! empty($record->license_domain)) {
            $domains = [(string) $record->license_domain];
        }

        $okCount = 0;
        foreach (array_unique($domains) as $domain) {
            if (! $this->isPushableDomain((string) $domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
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
