<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\User\User;
use Illuminate\Support\Collection;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\Subscription;

class ProductOwnership
{
    public function ownedFromSet(?User $actor, array $productIds): array
    {
        if (! $actor || $actor->isGuest() || empty($productIds)) return [];

        $subIds = Subscription::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->whereNull('license_revoked_at')
            ->whereIn('status', [
                ...Subscription::ACTIVE_STATUSES,
                ...Subscription::GRACE_STATUSES,
            ])
            ->pluck('product_id')
            ->all();

        $itemRows = OrderItem::query()
            ->whereIn('product_id', $productIds)
            ->whereNull('license_revoked_at')
            ->whereHas('product', fn ($q) => $q->whereIn('type', ['digital', 'service', 'course']))
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->get(['product_id', 'order_id']);

        $cancelledPairs = Subscription::query()
            ->where('user_id', $actor->id)
            ->whereIn('product_id', $productIds)
            ->where('status', 'cancelled')
            ->get(['order_id', 'product_id'])
            ->mapWithKeys(fn ($s) => [$s->order_id . ':' . $s->product_id => true])
            ->all();

        $itemIds = $itemRows
            ->reject(fn ($r) => isset($cancelledPairs[$r->order_id . ':' . $r->product_id]))
            ->pluck('product_id')
            ->all();

        return array_values(array_unique(array_merge($subIds, $itemIds)));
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
