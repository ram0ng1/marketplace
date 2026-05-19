<?php

namespace Ramon\Marketplace\Service;

use GuzzleHttp\ClientInterface;
use GuzzleHttp\Exception\GuzzleException;
use GuzzleHttp\Psr7\Request as GuzzleRequest;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Psr\Http\Message\ResponseInterface;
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
        protected ClientInterface $http,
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
        $payload      = $this->signPayload($packageName, $reason, $licenseKey);

        try {
            $response = $this->sendSignedPush($url, $payload, 'license-notifier', self::TIMEOUT);
            $code     = $response->getStatusCode();
            $body     = (string) $response->getBody();
            $ok       = $code >= 200 && $code < 300;

            $this->lastResult = [
                'ok'      => $ok,
                'url'     => $url,
                'http'    => $code,
                'domain'  => $domain,
                'package' => $packageName,
                'error'   => $ok ? null : 'http_' . $code,
                'body'    => substr($body, 0, 300),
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

    /**
     * Constrói o payload assinado por HMAC. Centralizado para os três
     * call-sites de outbound push compartilharem a mesma serialização.
     */
    protected function signPayload(string $packageName, string $reason, string $licenseKey): string
    {
        $timestamp = time();
        $signature = hash_hmac('sha256', $packageName . '|' . $timestamp . '|' . $reason, $licenseKey);

        return (string) json_encode([
            'package'   => $packageName,
            'timestamp' => $timestamp,
            'reason'    => $reason,
            'signature' => $signature,
        ], JSON_UNESCAPED_SLASHES);
    }

    /**
     * Envia o payload assinado via Guzzle injetado (cliente HTTP do framework).
     *
     * Em vez de `curl_init`/`curl_setopt_array` cru, usamos o ClientInterface
     * que respeita middleware Guzzle global, é mockável em testes (fechamento
     * por handler stack) e segue a convenção Flarum/Laravel para outbound.
     *
     * O `CURLOPT_RESOLVE` pinning do IP validado pelo `OutboundUrlGuard`
     * bloqueia DNS rebinding — a request real conecta no IP exato que
     * inspecionamos. Passado via `curl` option do Guzzle.
     */
    protected function sendSignedPush(string $url, string $payload, string $uaTag, int $timeout): ResponseInterface
    {
        $inspected = OutboundUrlGuard::inspect($url);

        $request = new GuzzleRequest('POST', $url, [
            'Content-Type' => 'application/json',
            'Accept'       => 'application/json',
            'User-Agent'   => 'ramon-marketplace/1.0 ' . $uaTag,
        ], $payload);

        return $this->http->send($request, [
            'connect_timeout' => self::CONNECT_TIMEOUT,
            'timeout'         => $timeout,
            'verify'          => true,
            'allow_redirects' => false,
            'http_errors'     => false,
            'curl'            => [
                CURLOPT_PROTOCOLS       => CURLPROTO_HTTPS,
                CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_RESOLVE         => [OutboundUrlGuard::curlResolveLine($inspected)],
            ],
        ]);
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
     * Itera todos os domínios cadastrados pra licença e dispara push de
     * recheck — usado para forçar revalidação imediata (admin "check-now"
     * ou quando uma assinatura volta da revogação).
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

        $payload = $this->signPayload($packageName, $reason, $key);
        $shortPackage = basename($packageName);
        $okCount = 0;

        foreach (array_unique($domains) as $domain) {
            if (! $this->isPushableDomain((string) $domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
            $url = $this->buildRecheckUrl((string) $domain, $shortPackage);
            try {
                $response = $this->sendSignedPush($url, $payload, 'license-recheck', self::TIMEOUT + 5);
                $code = $response->getStatusCode();
                $ok   = $code >= 200 && $code < 300;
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
     * Itera todos os domínios cadastrados pra licença e dispara push de
     * revoke — usado quando a assinatura entra em estado terminal e cada
     * domínio do cliente precisa receber o aviso.
     *
     * @param Subscription|OrderItem $record
     * @return int número de pushes bem-sucedidos
     */
    public function notifyRevokedAll($record, string $reason = 'revoked'): int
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

        $payload = $this->signPayload($packageName, $reason, $key);
        $shortPackage = basename($packageName);
        $okCount = 0;

        foreach (array_unique($domains) as $domain) {
            if (! $this->isPushableDomain((string) $domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
            $url = $this->buildUrl((string) $domain, $shortPackage);
            try {
                $response = $this->sendSignedPush($url, $payload, 'license-notifier', self::TIMEOUT);
                $code = $response->getStatusCode();
                $ok   = $code >= 200 && $code < 300;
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
