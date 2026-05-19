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
use Ramon\Marketplace\Service\License\InboundSignature;
use Ramon\Marketplace\Service\LicenseDomainGuard;
use Ramon\Marketplace\Service\LicensePayloadBuilder;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Subscription;

class CheckLicenseController implements RequestHandlerInterface
{
    /** Per-key daily cap. Wide enough to survive legitimate cache flushes. */
    protected const MAX_PER_DAY_PER_KEY = 48;
    /** Per-IP hourly cap. Fixed wallclock window so the limit can't be slid. */
    protected const MAX_PER_HOUR_PER_IP = 600;

    public function __construct(
        protected LoggerInterface $logger,
        protected LicenseSigner $signer,
        protected CacheRepository $cache,
        protected LicenseDomainGuard $domainGuard,
        protected LicensePayloadBuilder $payloadBuilder,
        protected InboundSignature $inboundSignature,
        protected ClientIp $clientIp,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $verification = $this->inboundSignature->verify($request);
        if (! $verification['ok']) {
            return $this->signatureFailureResponse($verification['error'] ?? 'unsigned_request');
        }

        $body    = (array) $request->getParsedBody();
        $key     = trim((string) ($body['key']     ?? ''));
        $package = trim((string) ($body['package'] ?? ''));
        $domain  = strtolower(trim((string) ($body['domain']  ?? '')));

        $ip = $this->clientIp->forRequest($request);
        $ua = (string) ($request->getHeaderLine('User-Agent') ?? '');
        $phpVer    = (string) ($body['php_version']    ?? '');
        $flarumVer = (string) ($body['flarum_version'] ?? '');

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

        if ($key !== '') {
            $dayWindow = floor(time() / 86400);
            $keyBucket = 'mp.license.rl.k.' . substr(hash('sha256', $key), 0, 16) . '.' . $dayWindow;
            $keyHits = (int) $this->cache->get($keyBucket, 0);
            if ($keyHits >= self::MAX_PER_DAY_PER_KEY) {
                $logKey = 'mp.license.rl.k.logged.' . substr(hash('sha256', $key), 0, 16);
                if (! $this->cache->has($logKey)) {
                    $this->logger->warning('[marketplace] license/check rate-limited (per key)', [
                        'key_hint' => substr($key, 0, 12) . '…',
                        'hits'     => $keyHits,
                    ]);
                    $this->cache->put($logKey, 1, 86400);
                }
                return new JsonResponse(['error' => 'rate_limited'], 429);
            }
            $this->cache->put($keyBucket, $keyHits + 1, 86400);
        }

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

        if ($package === '') {
            $logTelemetry('missing_package');
            return $this->respond(false, 'missing_package');
        }

        $model = $verification['model'] ?? null;
        if ($model instanceof Subscription) {
            $model->loadMissing('product.digital');
            return $this->checkSubscription($model, $package, $domain, $ip, $logTelemetry);
        }
        if ($model instanceof OrderItem) {
            $model->loadMissing(['order', 'product.digital']);
            return $this->checkOrderItem($model, $package, $domain, $ip, $logTelemetry);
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

    /**
     * Devolve uma resposta 401 não-assinada para falhas de verificação HMAC.
     * O corpo é cru (sem assinatura Ed25519) porque o cliente ainda não
     * provou conhecer a `license_key`. `invalid_license` (chave inexistente)
     * é deliberadamente colapsado no mesmo shape de `bad_signature` para que
     * varredores anônimos não consigam usar o endpoint como oráculo de
     * enumeração — todas as falhas inbound parecem iguais.
     */
    protected function signatureFailureResponse(string $error): JsonResponse
    {
        $code = match ($error) {
            'unsigned_request', 'stale_timestamp' => $error,
            default => 'bad_signature',
        };
        return new JsonResponse(['error' => $code], 401);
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
