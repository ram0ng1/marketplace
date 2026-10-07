<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\User\User;
use Illuminate\Support\Collection;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\Service\PlanAccessService;
use Ramon\Marketplace\Subscription;

class ProductOwnership
{
    public function __construct(
        protected PlanAccessService $plans,
    ) {}

    public function ownedFromSet(?User $actor, array $productIds): array
    {
        if (! $actor || $actor->isGuest() || empty($productIds)) return [];

        $liveStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];
        $subs = Subscription::query()->toBase()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->where(fn ($q) => $q
                ->where(fn ($live) => $live->whereNull('license_revoked_at')->whereIn('status', $liveStatuses))
                ->orWhere('status', 'cancelled'))
            ->get(['product_id', 'order_id', 'status']);

        $subIds = [];
        $cancelledPairs = [];
        foreach ($subs as $sub) {
            if ($sub->status === 'cancelled') {
                $cancelledPairs[$sub->order_id . ':' . $sub->product_id] = true;
            } else {
                $subIds[] = $sub->product_id;
            }
        }

        $itemRows = OrderItem::query()
            ->whereIn('product_id', $productIds)
            ->whereNull('license_revoked_at')
            ->whereHas('product', fn ($q) => $q->whereIn('type', ['digital', 'service', 'course']))
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->get(['product_id', 'order_id']);

        $itemIds = $itemRows
            ->reject(fn ($r) => isset($cancelledPairs[$r->order_id . ':' . $r->product_id]))
            ->pluck('product_id')
            ->all();

        $planIds = array_intersect($this->plansGrantedProductIds($actor), $productIds);

        return array_values(array_unique(array_merge($subIds, $itemIds, $planIds)));
    }

    /**
     * Produtos concedidos pelos planos ATIVOS do ator: a união de
     * `plan_grants_product_ids` com os produtos do `plan_grants_bundle_id` de
     * cada plano vigente. Computado da posse atual — perder o plano (cancelar,
     * expirar, desativar) remove o acesso sem nenhuma concessão persistida.
     * Batch: uma query nos planos ativos e uma nos bundles referenciados.
     *
     * @return list<int>
     */
    public function plansGrantedProductIds(?User $actor): array
    {
        if (! $actor || $actor->isGuest()) return [];

        $entitled = $this->plans->entitledPlanProductIds((int) $actor->id);
        if ($entitled === []) return [];

        /** @var \Illuminate\Support\Collection<int, Product> $plans */
        $plans = Product::query()
            ->whereIn('id', $entitled)
            ->where(function ($w) {
                $w->whereNotNull('plan_grants_product_ids')
                    ->orWhereNotNull('plan_grants_bundle_id');
            })
            ->get(['id', 'plan_grants_product_ids', 'plan_grants_bundle_id']);
        if ($plans->isEmpty()) return [];

        $granted = [];
        $bundleIds = [];
        foreach ($plans as $plan) {
            $direct = $plan->plan_grants_product_ids;
            if (is_array($direct)) {
                foreach ($direct as $pid) {
                    $pid = (int) $pid;
                    if ($pid > 0) $granted[] = $pid;
                }
            }
            $bundleId = (int) $plan->plan_grants_bundle_id;
            if ($bundleId > 0) $bundleIds[] = $bundleId;
        }

        if ($bundleIds !== []) {
            $bundleProductIds = Bundle::query()
                ->whereIn('marketplace_bundles.id', array_values(array_unique($bundleIds)))
                ->join('marketplace_bundle_products', 'marketplace_bundles.id', '=', 'marketplace_bundle_products.bundle_id')
                ->pluck('marketplace_bundle_products.product_id')
                ->all();
            foreach ($bundleProductIds as $pid) {
                $pid = (int) $pid;
                if ($pid > 0) $granted[] = $pid;
            }
        }

        return array_values(array_unique($granted));
    }

    /** Single product convenience. */
    public function owns(?User $actor, Product $product): bool
    {
        return in_array($product->id, $this->ownedFromSet($actor, [$product->id]), true);
    }

    public function wasPurchasedBy(?User $actor, Product $product): bool
    {
        if (! $actor || $actor->isGuest()) return false;
        return OrderItem::query()
            ->where('product_id', $product->id)
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->exists();
    }

    public function canView(?User $actor, Product $product): bool
    {
        if ($product->visibility !== Product::VISIBILITY_PRIVATE) return true;
        if ($actor && ! $actor->isGuest() && $actor->isAdmin())   return true;
        if ($this->wasPurchasedBy($actor, $product)) return true;
        if (in_array((int) $product->id, $this->plansGrantedProductIds($actor), true)) return true;
        return $this->hasActiveGrant($actor, $product);
    }

    public function hasActiveGrant(?User $actor, Product $product): bool
    {
        if (! $actor || $actor->isGuest()) return false;
        return ProductGrant::query()
            ->where('product_id', $product->id)
            ->where('user_id', $actor->id)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', Carbon::now());
            })
            ->exists();
    }

    public function filterVisible(?User $actor, Collection $products): Collection
    {
        $privateIds = $products
            ->where('visibility', Product::VISIBILITY_PRIVATE)
            ->pluck('id')
            ->all();
        if (empty($privateIds)) return $products;
        if ($actor && ! $actor->isGuest() && $actor->isAdmin()) return $products;
        $owned   = array_flip($this->ownedFromSet($actor, $privateIds));
        $granted = array_flip($this->grantedFromSet($actor, $privateIds));
        return $products
            ->filter(fn (Product $p) => $p->visibility !== Product::VISIBILITY_PRIVATE
                || isset($owned[$p->id])
                || isset($granted[$p->id]))
            ->values();
    }

    public function grantedFromSet(?User $actor, array $productIds): array
    {
        if (! $actor || $actor->isGuest() || empty($productIds)) return [];
        return ProductGrant::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', Carbon::now());
            })
            ->pluck('product_id')
            ->all();
    }
}
