<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\LicenseDomainGuard;
use Ramon\Marketplace\Service\LicensePayloadBuilder;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/license/check
 * body: key=xxx&package=vendor/name&domain=site.com&php_version=8.3&flarum_version=...
 *
 * Endpoint público — extensão do cliente bate aqui periodicamente.
 *
 * **CAMADAS DE PROTEÇÃO:**
 *  - Camada 1: além de `valid: true/false`, retorna `payload_b64`+`signature_b64`
 *    com dados server-side que a extensão precisa pra rodar features. Patchar
 *    `isValid()` no cliente não recupera o payload — sem isso a extensão fica
 *    inerte mesmo "validada".
 *  - Camada 5: até N domínios autorizados (default 3) por licença. Domínio
 *    além do limite é rejeitado e logado pra revisão admin.
 *  - Telemetria: cada call (sucesso ou falha) é registrada (license_key_hint,
 *    domain, ip, ua, php/flarum version). Alimenta painel "Anomalias" e
 *    heurística de auto-revoke.
 *  - Rate limit: 5/dia por chave, 600/h por IP.
 *  - Tudo assinado Ed25519 — atacante MITM não forja resposta `valid:true`.
 */
class CheckLicenseController implements RequestHandlerInterface
{
    /** Cap diário por licença. Bumpado de 5→48: cliente legítimo após
     * cache flush (deploy, container restart, php-cache miss) bate
     * facilmente mais que 5/dia. 48 cobre 2/h, ainda bloqueia abuso. */
    protected const MAX_PER_DAY_PER_KEY = 48;
    /** Cap horário por IP. Fixed-window por hora (wallclock-aligned) — não
     * desliza, atacante não estende a janela indefinidamente. */
    protected const MAX_PER_HOUR_PER_IP = 600;

    public function __construct(
        protected LoggerInterface $logger,
        protected LicenseSigner $signer,
        protected CacheRepository $cache,
        protected LicenseDomainGuard $domainGuard,
        protected LicensePayloadBuilder $payloadBuilder,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body    = (array) $request->getParsedBody();
        $key     = trim((string) ($body['key']     ?? ''));
        $package = trim((string) ($body['package'] ?? ''));
        $domain  = strtolower(trim((string) ($body['domain']  ?? '')));

        // IP via helper que trata proxies (com trust_forwarded_for=1).
        // Default: $request->getAttribute('ipAddress') que respeita
        // trustedProxies do Flarum.
        $ip = ClientIp::resolve($request);
        $ua = (string) ($request->getHeaderLine('User-Agent') ?? '');
        $phpVer    = (string) ($body['php_version']    ?? '');
        $flarumVer = (string) ($body['flarum_version'] ?? '');

        // Telemetria: NÃO roda em rate-limited (CLAUDE.md §18/§23 — atacante
        // a 100 req/s enchia a tabela de rows mesmo com 429). Os requests
        // bloqueados são contados via log estruturado (warning) com sample.
        $logTelemetry = function (string $result) use ($key, $domain, $ip, $ua, $phpVer, $flarumVer, $package) {
            if ($key === '') return;
            $this->domainGuard->recordTelemetry([
                'license_key'    => $key,
                'domain'         => $domain ?: null,
                'ip'             => $ip,
                'user_agent'     => $ua,
                'php_version'    => $phpVer,
                'flarum_version' => $flarumVer,
                'package'        => $package,
                'result'         => $result,
            ]);
        };

        // ── Rate limit por chave ────────────────────────────────────────
        // Fixed-window por DIA (wallclock-aligned a 00:00 UTC). TTL não
        // estendido a cada call — atacante não desliza a janela.
        if ($key !== '') {
            $dayWindow = floor(time() / 86400);
            $keyBucket = 'mp.license.rl.k.' . substr(hash('sha256', $key), 0, 16) . '.' . $dayWindow;
            $keyHits = (int) $this->cache->get($keyBucket, 0);
            if ($keyHits >= self::MAX_PER_DAY_PER_KEY) {
                // Log com sample 1/dia/chave pra não floodar.
                $logKey = 'mp.license.rl.k.logged.' . substr(hash('sha256', $key), 0, 16);
                if (! $this->cache->has($logKey)) {
                    $this->logger->warning('[marketplace] license/check rate-limited (per key)', [
                        'key_hint' => substr($key, 0, 12) . '…',
                        'hits'     => $keyHits,
                    ]);
                    $this->cache->put($logKey, 1, 86400);
                }
                // SEM logTelemetry — bloqueia o vetor de telemetry-flood.
                // SEM increment adicional — counter já está no cap.
                return new JsonResponse(['error' => 'rate_limited'], 429);
            }
            // TTL = 86400 só na primeira cravação (depois `add` falha pra
            // valores existentes; repomos com `put` mas o TTL não estende
            // porque o KEY tem a janela embutida — quando vira, é uma chave
            // diferente que começa do zero).
            $this->cache->put($keyBucket, $keyHits + 1, 86400);
        }

        // ── Rate limit por IP ───────────────────────────────────────────
        // Fixed-window POR HORA — mesmo padrão wallclock-aligned.
        $hourWindow = floor(time() / 3600);
        $ipBucket = 'mp.license.rl.ip.' . substr(hash('sha256', $ip), 0, 16) . '.' . $hourWindow;
        $ipHits = (int) $this->cache->get($ipBucket, 0);
        if ($ipHits >= self::MAX_PER_HOUR_PER_IP) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($ipBucket, $ipHits + 1, 3600);

        if ($key === '') {
            return $this->respond(false, 'missing_key');
        }

        // Package obrigatório — sem ele, o LicensePayloadBuilder geraria
        // um bundle com binding vazio (CLAUDE.md §3 / F-013/F-023).
        if ($package === '') {
            $logTelemetry('missing_package');
            return $this->respond(false, 'missing_package');
        }

        $sub = Subscription::with('product.digital')->where('license_key', $key)->first();
        if ($sub) {
            return $this->checkSubscription($sub, $package, $domain, $ip, $logTelemetry);
        }

        $item = OrderItem::with('order', 'product.digital')->where('license_key', $key)->first();
        if ($item) {
            return $this->checkOrderItem($item, $package, $domain, $ip, $logTelemetry);
        }

        $logTelemetry('not_found');
        return $this->respond(false, 'not_found');
    }

    protected function checkSubscription(
        Subscription $sub,
        string $package,
        string $domain,
        string $ip,
        callable $logTelemetry
    ): JsonResponse {
        // Domain authorization (até N domínios)
        $auth = $this->domainGuard->authorize($sub->license_key, $domain, $ip);
        if (! $auth['allowed']) {
            $logTelemetry('domain_' . $auth['reason']);
            return $this->respond(false, 'domain_' . $auth['reason'], ['kind' => 'subscription']);
        }

        $sub->last_checked_at = Carbon::now();
        $sub->save();

        if ($sub->license_revoked_at) {
            $logTelemetry('revoked');
            return $this->respond(false, 'revoked', ['kind' => 'subscription', 'package' => $sub->product?->package_name]);
        }

        if ($package !== '' && $sub->product?->package_name && $sub->product->package_name !== $package) {
            $logTelemetry('package_mismatch');
            return $this->respond(false, 'package_mismatch');
        }

        $valid = in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true);
        $reason = match (true) {
            $sub->status === 'active'    => 'active',
            $sub->status === 'trialing'  => 'trialing',
            $sub->status === 'past_due'  => 'grace',
            $sub->status === 'cancelled' => 'sub_cancelled',
            $sub->status === 'unpaid'    => 'sub_unpaid',
            default                      => 'sub_' . $sub->status,
        };

        $logTelemetry($valid ? 'ok' : $reason);

        $extras = [
            'kind'                 => 'subscription',
            'package'              => $sub->product?->package_name,
            'expires_at'           => $sub->current_period_end?->toIso8601String(),
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
            'saas'                 => (bool) $sub->product?->isSaas(),
        ];

        // Camada 1: payload server-side (só pra licenças válidas)
        if ($valid) {
            $extras['payload_bundle'] = $this->buildPayloadBundle(
                $sub->product, $sub->license_key, $package, $domain
            );
        }

        return $this->respond($valid, $reason, $extras);
    }

    protected function checkOrderItem(
        OrderItem $item,
        string $package,
        string $domain,
        string $ip,
        callable $logTelemetry
    ): JsonResponse {
        $auth = $this->domainGuard->authorize($item->license_key, $domain, $ip);
        if (! $auth['allowed']) {
            $logTelemetry('domain_' . $auth['reason']);
            return $this->respond(false, 'domain_' . $auth['reason'], ['kind' => 'one_time']);
        }

        $item->last_checked_at = Carbon::now();
        $item->save();

        if ($item->license_revoked_at) {
            $logTelemetry('revoked');
            return $this->respond(false, 'revoked', ['kind' => 'one_time', 'package' => $item->product?->package_name]);
        }

        if ($package !== '' && $item->product?->package_name && $item->product->package_name !== $package) {
            $logTelemetry('package_mismatch');
            return $this->respond(false, 'package_mismatch');
        }

        $paid = $item->order?->payment_status === 'paid'
             && ! in_array($item->order?->status, ['Cancelled', 'Refunded'], true);

        $logTelemetry($paid ? 'ok' : 'not_paid');

        $extras = [
            'kind'    => 'one_time',
            'package' => $item->product?->package_name,
            'saas'    => (bool) $item->product?->isSaas(),
        ];

        if ($paid) {
            $extras['payload_bundle'] = $this->buildPayloadBundle(
                $item->product, $item->license_key, $package, $domain
            );
        }

        return $this->respond($paid, $paid ? 'paid' : 'not_paid', $extras);
    }

    /** @return array{payload: string, signature: string, expires_at: string}|null */
    protected function buildPayloadBundle($product, string $licenseKey, string $package, string $domain): ?array
    {
        $bundle = $this->payloadBuilder->getOrBuild($product, $licenseKey, $package, $domain);
        if (! $bundle) return null;

        return [
            'payload'    => base64_encode($bundle['payload']),
            'signature'  => $bundle['signature'],
            'expires_at' => $bundle['expires_at']->toIso8601String(),
        ];
    }

    protected function respond(bool $valid, string $reason, array $extra = []): JsonResponse
    {
        $payload = json_encode(array_merge([
            'valid'      => $valid,
            'reason'     => $reason,
            'checked_at' => Carbon::now()->toIso8601String(),
        ], $extra), JSON_UNESCAPED_SLASHES);

        $signature = $this->signer->sign($payload);

        return new JsonResponse([
            'payload'   => $payload,
            'signature' => $signature,
        ]);
    }
}
