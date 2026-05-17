<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

class ListMySubscriptionsController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $syncKey = 'mp.subs.sync.' . (int) $actor->id;
        if (! $this->cache->has($syncKey)) {
            $this->cache->put($syncKey, 1, 3600);
            $this->reconcileSubscriptions((int) $actor->id);
        }

        $subs = Subscription::with('product')
            ->where('user_id', $actor->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($s) => [
                'id'                   => $s->id,
                'product_id'           => $s->product_id,
                'product_name'         => $s->product?->name,
                'product_image'        => $s->product?->image,
                'product_type'         => $s->product?->type,
                'package_name'         => $s->product?->package_name,
                'billing_cycle'        => $s->product?->billing_cycle,
                'price'                => (float) ($s->product?->price ?? 0),
                'status'               => $s->status,
                'cancel_at_period_end' => (bool) $s->cancel_at_period_end,
                'current_period_end'   => $s->current_period_end?->toIso8601String(),
                'started_at'           => $s->started_at?->toIso8601String(),
                'ended_at'             => $s->ended_at?->toIso8601String(),
                'license_key'          => $s->license_key,
                'license_revoked_at'   => $s->license_revoked_at?->toIso8601String(),
                'is_one_time'          => false,
                'order_id'             => $s->order_id,
                'can_regenerate'       => $s->license_revoked_at !== null
                                          && $s->hasAccess()
                                          && $s->product?->type !== 'service'
                                          && ! $s->revoked_by_admin
                                          && (bool) $this->settings->get('marketplace.allow_self_regenerate', '1'),
            ])->values();

        $serviceItems = OrderItem::with('product', 'order.activation')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid'))
            ->whereHas('product', fn ($q) => $q
                ->where('type', 'service')
                ->where('billing_cycle', 'one_time'))
            ->whereNull('license_revoked_at')
            ->orderByDesc('id')
            ->get();

        $oneTimeServiceEntries = $serviceItems->map(function ($it) {
            $p = $it->product;
            $order = $it->order;

            $isCancelled = in_array($order?->status, ['Cancelled', 'Refunded'], true)
                        || $order?->payment_status === 'refunded'
                        || $it->license_revoked_at !== null;
            $endedAt = null;
            if ($isCancelled) {
                $endedAt = $it->license_revoked_at
                    ?? $order?->cancelled_at
                    ?? $order?->updated_at;
            }

            $isManualPending = $p?->manual_activation
                && (! $order?->activation || $order->activation->status !== 'activated');

            $status = $isCancelled
                ? 'cancelled'
                : ($isManualPending ? 'incomplete' : 'active');

            return [
                'id'                   => -1 * $it->id,
                'product_id'           => $p?->id,
                'product_name'         => $p?->name ?? $it->product_name,
                'product_image'        => $p?->image,
                'product_type'         => 'service',
                'package_name'         => null,
                'billing_cycle'        => 'one_time',
                'price'                => (float) $it->price,
                'status'               => $status,
                'cancel_at_period_end' => false,
                'current_period_end'   => null,
                'started_at'           => $order?->paid_at?->toIso8601String(),
                'ended_at'             => $endedAt?->toIso8601String(),
                'license_key'          => null,
                'license_revoked_at'   => $it->license_revoked_at?->toIso8601String(),
                'is_one_time'          => true,
                'order_id'             => $order?->id,
                'can_regenerate'       => false,
            ];
        });

        $all = $subs->concat($oneTimeServiceEntries);

        return new JsonResponse(['data' => $all]);
    }

    protected function reconcileSubscriptions(int $userId): void
    {
        $myPaidOrders = Order::with('items.product')
            ->where('user_id', $userId)
            ->where('payment_status', 'paid')
            ->get();
        $myOrderIds = $myPaidOrders->pluck('id');
        if ($myOrderIds->isNotEmpty()) {
            Subscription::whereIn('order_id', $myOrderIds)
                ->whereNull('user_id')
                ->update(['user_id' => $userId]);
        }

        $now = Carbon::now();
        foreach ($myPaidOrders as $order) {
            foreach ($order->items as $it) {
                $product = $it->product;
                if (! $product) continue;
                $cycle = $product->billing_cycle ?? 'one_time';
                if ($cycle === 'one_time') continue;

                $exists = Subscription::where('order_id', $order->id)
                    ->where('product_id', $product->id)
                    ->exists();
                if ($exists) continue;

                $isManualPending = $product->type === 'service'
                    && $product->manual_activation
                    && (! $order->activation || $order->activation->status !== 'activated');

                Subscription::create([
                    'user_id'              => $userId,
                    'product_id'           => $product->id,
                    'order_id'             => $order->id,
                    'status'               => $isManualPending ? 'incomplete' : 'active',
                    'started_at'           => $order->paid_at ?? $now,
                    'current_period_start' => $order->paid_at ?? $now,
                    'current_period_end'   => $cycle === 'yearly'
                        ? ($order->paid_at ?? $now)->copy()->addYear()
                        : ($order->paid_at ?? $now)->copy()->addMonth(),
                    'license_key'          => $product->type !== 'service'
                        ? Subscription::generateLicenseKey()
                        : null,
                ]);
            }
        }

        $duplicates = Subscription::where('user_id', $userId)
            ->whereNotNull('order_id')
            ->get()
            ->groupBy(fn ($s) => $s->order_id . ':' . $s->product_id)
            ->filter(fn ($group) => $group->count() > 1);
        foreach ($duplicates as $group) {
            $keep = $group->firstWhere('stripe_subscription_id', '!=', null) ?? $group->first();
            foreach ($group as $sub) {
                if ($sub->id !== $keep->id) {
                    $sub->delete();
                }
            }
        }

        Subscription::with('order.activation')
            ->where('user_id', $userId)
            ->where('status', 'incomplete')
            ->get()
            ->each(function ($sub) {
                if ($sub->order?->activation?->status === 'activated') {
                    $sub->status = 'active';
                    $sub->save();
                }
            });
    }
}
