<?php

namespace Ramon\Marketplace\Service;

use GuzzleHttp\ClientInterface;
use GuzzleHttp\Exception\GuzzleException;
use GuzzleHttp\Pool;
use GuzzleHttp\Promise\PromiseInterface;
use GuzzleHttp\Promise\RejectedPromise;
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

    /** Limite de pushes HTTP concorrentes no fan-out por domínio. */
    public const PUSH_CONCURRENCY = 5;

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
    public function notifyRevoked($record, string $reason = 'revoked', ?string $prefetchedDomain = null): bool
    {
        $domain = $this->resolvePushDomain($record, $prefetchedDomain);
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
        [$request, $options] = $this->buildSignedPush($url, $payload, $uaTag, $timeout);
        return $this->http->send($request, $options);
    }

    /**
     * Variante assíncrona de {@see sendSignedPush}, usada pelo fan-out
     * concorrente de {@see notifyAllDomains}. Mesma request, mesmas opções
     * de transporte (incluindo o pinning de IP do `OutboundUrlGuard`).
     */
    protected function sendSignedPushAsync(string $url, string $payload, string $uaTag, int $timeout): PromiseInterface
    {
        [$request, $options] = $this->buildSignedPush($url, $payload, $uaTag, $timeout);
        return $this->http->sendAsync($request, $options);
    }

    /**
     * Monta a request assinada e as opções de transporte compartilhadas
     * pelos caminhos síncrono e assíncrono de push.
     *
     * @return array{0: GuzzleRequest, 1: array<string,mixed>}
     */
    private function buildSignedPush(string $url, string $payload, string $uaTag, int $timeout): array
    {
        $inspected = OutboundUrlGuard::inspect($url);

        $request = new GuzzleRequest('POST', $url, [
            'Content-Type' => 'application/json',
            'Accept'       => 'application/json',
            'User-Agent'   => 'ramon-marketplace/1.0 ' . $uaTag,
        ], $payload);

        $options = [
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
        ];

        return [$request, $options];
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

    /**
     * Resolve o domínio de push de um registro. Quando o caller já
     * pré-resolveu o domínio em lote (ver {@see prefetchPushDomains}), passa
     * `$prefetchedDomain` e nenhuma query extra é emitida — é o que elimina
     * o N+1 nos loops de sync de licenças. `''` significa "sem LicenseDomain
     * cadastrado" e cai no fallback `$record->license_domain`.
     */
    protected function resolvePushDomain($record, ?string $prefetchedDomain = null): string
    {
        if ($prefetchedDomain !== null) {
            return $prefetchedDomain !== ''
                ? $prefetchedDomain
                : (string) ($record->license_domain ?? '');
        }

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
     * Pré-resolve, numa única query `whereIn`, o domínio de push de um
     * conjunto de license keys. O caller que itera um lote chama isto
     * uma vez e depois `notifyRevoked($record, $reason, $map[$key] ?? '')`,
     * trocando N queries `LicenseDomain` por uma só.
     *
     * @param  iterable<string|null> $licenseKeys
     * @return array<string,string>  [license_key => domain]
     */
    public function prefetchPushDomains(iterable $licenseKeys): array
    {
        $keys = [];
        foreach ($licenseKeys as $k) {
            $k = (string) ($k ?? '');
            if ($k !== '') $keys[$k] = true;
        }
        if (empty($keys)) return [];

        return LicenseDomain::query()
            ->whereIn('license_key', array_keys($keys))
            ->where('blocked', false)
            ->orderByDesc('last_seen_at')
            ->get(['license_key', 'domain'])
            ->groupBy('license_key')
            ->map(fn ($rows) => (string) $rows->first()->domain)
            ->all();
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
        return $this->notifyAllDomains(
            $record,
            $reason,
            fn (string $domain, string $shortPackage) => $this->buildRecheckUrl($domain, $shortPackage),
            'license-recheck',
            self::TIMEOUT + 5,
        );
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
        return $this->notifyAllDomains(
            $record,
            $reason,
            fn (string $domain, string $shortPackage) => $this->buildUrl($domain, $shortPackage),
            'license-notifier',
            self::TIMEOUT,
        );
    }

    /**
     * Núcleo compartilhado de {@see notifyRecheckAll} e {@see notifyRevokedAll}:
     * carrega todos os domínios da licença, assina o payload uma vez e dispara
     * os pushes com concorrência limitada via {@see Pool}. Antes era um loop
     * síncrono — N domínios custavam N×timeout sequenciais e podiam estourar o
     * timeout do job da fila. Os dois públicos diferem só no construtor de URL,
     * na tag de User-Agent e no timeout — passados como parâmetros.
     *
     * @param Subscription|OrderItem         $record
     * @param callable(string,string):string $urlBuilder (domain, shortPackage) => url
     * @return int número de pushes bem-sucedidos
     */
    private function notifyAllDomains($record, string $reason, callable $urlBuilder, string $uaTag, int $timeout): int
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

        // Resolve e valida os alvos antes do fan-out; índices sequenciais
        // casam com as chaves do gerador e dos callbacks do Pool.
        $targets = [];
        foreach (array_unique($domains) as $domain) {
            $domain = (string) $domain;
            if (! $this->isPushableDomain($domain)) {
                $this->lastResult = ['ok' => false, 'error' => 'invalid_domain', 'domain' => $domain, 'package' => $packageName];
                continue;
            }
            $targets[] = ['domain' => $domain, 'url' => $urlBuilder($domain, $shortPackage)];
        }
        if (empty($targets)) return 0;

        $okCount = 0;

        $requests = function () use ($targets, $payload, $uaTag, $timeout) {
            foreach ($targets as $target) {
                yield function () use ($target, $payload, $uaTag, $timeout): PromiseInterface {
                    try {
                        return $this->sendSignedPushAsync($target['url'], $payload, $uaTag, $timeout);
                    } catch (\Throwable $e) {
                        // OutboundUrlGuard::inspect() pode lançar — converte
                        // para rejeição tratada pelo callback `rejected`.
                        return new RejectedPromise($e);
                    }
                };
            }
        };

        $pool = new Pool($this->http, $requests(), [
            'concurrency' => self::PUSH_CONCURRENCY,
            'fulfilled'   => function (ResponseInterface $response, int $index) use (&$okCount, $targets, $packageName) {
                $target = $targets[$index];
                $code   = $response->getStatusCode();
                $ok     = $code >= 200 && $code < 300;
                if ($ok) $okCount++;
                $this->lastResult = [
                    'ok'      => $ok,
                    'url'     => $target['url'],
                    'http'    => $code,
                    'domain'  => $target['domain'],
                    'package' => $packageName,
                    'error'   => $ok ? null : 'http_' . $code,
                ];
            },
            'rejected'    => function ($reason, int $index) use ($targets, $packageName) {
                $target = $targets[$index];
                $this->lastResult = [
                    'ok'      => false,
                    'url'     => $target['url'],
                    'domain'  => $target['domain'],
                    'package' => $packageName,
                    'error'   => $reason instanceof \Throwable ? $reason->getMessage() : (string) $reason,
                ];
            },
        ]);

        $pool->promise()->wait();

        return $okCount;
    }
}
