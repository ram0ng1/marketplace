<?php

namespace Ramon\Marketplace\Service\Cart;

use Flarum\User\User;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Responde "o ator já possui este produto?" para barrar recompra no carrinho e
 * no checkout. Não é a regra de visibilidade de produto privado — essa vive em
 * {@see \Ramon\Marketplace\Service\ProductOwnership}.
 */
class CartOwnershipChecker
{
    /**
     * Físicos e pool são sempre re-compráveis; produtos de assinatura contam
     * apenas com assinatura ativa/grace; digitais/serviços one-time contam com
     * order item pago. Guests nunca possuem nada. Resolve o lote inteiro em
     * ≤2 queries, sem N+1.
     *
     * @param  iterable<?Product> $products
     * @return array<int,true>    mapa [product_id => true] dos já possuídos
     */
    public function ownedProductIds(User $actor, iterable $products): array
    {
        if ($actor->isGuest()) {
            return [];
        }

        $subProductIds  = [];
        $itemProductIds = [];
        foreach ($products as $product) {
            if (! $product || $product->isPhysical() || $product->isUniquePerBuyer()) {
                continue;
            }
            if ($product->isSubscription()) {
                $subProductIds[$product->id] = true;
            } else {
                $itemProductIds[$product->id] = true;
            }
        }

        $owned = [];

        if ($subProductIds) {
            $rows = Subscription::query()
                ->where('user_id', $actor->id)
                ->whereIn('product_id', array_keys($subProductIds))
                ->whereNull('license_revoked_at')
                ->whereIn('status', [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ])
                ->pluck('product_id');
            foreach ($rows as $pid) {
                $owned[(int) $pid] = true;
            }
        }

        if ($itemProductIds) {
            $rows = OrderItem::query()
                ->whereIn('product_id', array_keys($itemProductIds))
                ->whereIn('product_type', ['digital', 'service'])
                ->whereNull('license_revoked_at')
                ->whereHas('order', fn ($q) => $q
                    ->where('user_id', $actor->id)
                    ->where('payment_status', 'paid'))
                ->pluck('product_id');
            foreach ($rows as $pid) {
                $owned[(int) $pid] = true;
            }
        }

        return $owned;
    }
}
