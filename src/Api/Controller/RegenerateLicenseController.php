<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Subscription;

class RegenerateLicenseController implements RequestHandlerInterface
{
    /** Minimum gap between successive regenerations by the same owner. */
    protected const COOLDOWN_SECONDS = 86400;
    /** Per-user daily cap — defense in depth against scope switching. */
    protected const MAX_PER_USER_PER_DAY = 5;
    /** Scope allowlist — prevents typos from hitting a match() default. */
    protected const ALLOWED_SCOPES = ['subscription', 'one_time'];

    public function __construct(
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
        protected SettingsRepositoryInterface $settings,
        protected LicenseNotifier $notifier,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        if (! (bool) $this->settings->get('marketplace.allow_self_regenerate', '1')) {
            return new JsonResponse(['error' => 'regeneration_disabled'], 422);
        }

        $routeParams = $request->getAttribute('routeParameters', []) ?? [];
        $scope = (string) ($routeParams['scope'] ?? '');
        $id    = (int)    ($routeParams['id']    ?? 0);

        if (! in_array($scope, self::ALLOWED_SCOPES, true) || $id <= 0) {
            throw new RouteNotFoundException();
        }

        $dayWindow = floor(time() / 86400);
        $globalKey = sprintf('mp.regen.user.%d.%s', (int) $actor->id, $dayWindow);
        $globalHits = (int) $this->cache->get($globalKey, 0);
        if ($globalHits >= self::MAX_PER_USER_PER_DAY) {
            $this->logger->warning('[marketplace] regenerate blocked by global cap', [
                'user_id' => $actor->id, 'hits' => $globalHits,
            ]);
            return new JsonResponse([
                'error'           => 'cooldown',
                'retry_after_sec' => 86400 - (time() % 86400),
            ], 429);
        }

        $cacheKey = sprintf('mp.regen.%d.%s.%d', (int) $actor->id, $scope, $id);
        if ($this->cache->has($cacheKey)) {
            $this->logger->warning('[marketplace] regenerate blocked by cooldown', [
                'scope' => $scope, 'id' => $id, 'user_id' => $actor->id,
            ]);
            return new JsonResponse([
                'error'           => 'cooldown',
                'retry_after_sec' => self::COOLDOWN_SECONDS,
            ], 429);
        }

        $response = match ($scope) {
            'subscription' => $this->regenerateSubscription($actor, $id),
            'one_time'     => $this->regenerateOrderItem($actor, $id),
        };

        if ($response->getStatusCode() === 200) {
            $this->cache->put($cacheKey, 1, self::COOLDOWN_SECONDS);
            $this->cache->put($globalKey, $globalHits + 1, 86400);
            $this->logger->info('[marketplace] license regenerated', [
                'scope' => $scope, 'id' => $id, 'user_id' => $actor->id,
            ]);
        }

        return $response;
    }

    protected function regenerateSubscription($actor, int $id): JsonResponse
    {
        $sub = Subscription::with('product')->find($id);
        if (! $sub) throw new RouteNotFoundException();
        if ((int) $sub->user_id !== (int) $actor->id) throw new PermissionDeniedException();

        if (! $sub->hasAccess()) {
            return new JsonResponse([
                'error'  => 'plan_inactive',
                'status' => $sub->status,
            ], 422);
        }

        if ($sub->revoked_by_admin) {
            return new JsonResponse(['error' => 'admin_revoked'], 422);
        }

        if ($sub->product?->type === 'service') {
            return new JsonResponse(['error' => 'service_has_no_license'], 422);
        }

        $sub->license_key        = Subscription::generateLicenseKey();
        $sub->license_revoked_at = null;
        $sub->license_domain     = null;
        $sub->last_checked_at    = null;
        $sub->save();

        try {
            $this->notifier->notifyRecheckAll($sub, 'rotated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] notifyRecheckAll failed after regen', [
                'sub_id' => $sub->id, 'err' => $e->getMessage(),
            ]);
        }

        return new JsonResponse(['data' => [
            'scope'       => 'subscription',
            'id'          => $sub->id,
            'license_key' => $sub->license_key,
        ]]);
    }

    protected function regenerateOrderItem($actor, int $id): JsonResponse
    {
        $item = OrderItem::with('order', 'product')->find($id);
        if (! $item) throw new RouteNotFoundException();
        if ((int) ($item->order?->user_id ?? 0) !== (int) $actor->id) throw new PermissionDeniedException();

        if ($item->order?->payment_status !== 'paid') {
            return new JsonResponse([
                'error'  => 'order_not_paid',
                'status' => $item->order?->payment_status,
            ], 422);
        }

        if ($item->revoked_by_admin) {
            return new JsonResponse(['error' => 'admin_revoked'], 422);
        }

        // Entitlement expirado (trial/one-time) é auto-revogado pelo
        // SyncLicensesCommand SEM `revoked_by_admin`; sem este gate o comprador
        // zeraria `license_revoked_at` pela regeneração e restauraria o acesso
        // até a próxima passada do cron. Expiração é lifecycle, não auto-serviço.
        if ($item->expires_at !== null && $item->expires_at->isPast()) {
            return new JsonResponse(['error' => 'license_expired'], 422);
        }

        $item->license_key        = OrderItem::generateLicenseKey();
        $item->license_revoked_at = null;
        $item->license_domain     = null;
        $item->last_checked_at    = null;
        $item->save();

        try {
            $this->notifier->notifyRecheckAll($item, 'rotated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] notifyRecheckAll failed after regen', [
                'item_id' => $item->id, 'err' => $e->getMessage(),
            ]);
        }

        return new JsonResponse(['data' => [
            'scope'       => 'one_time',
            'id'          => $item->id,
            'license_key' => $item->license_key,
        ]]);
    }
}
