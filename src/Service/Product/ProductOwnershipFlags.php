<?php

namespace Ramon\Marketplace\Service\Product;

use Flarum\User\User;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Calcula os flags por-ator exibidos no detalhe de um produto: assinatura
 * ativa (em grace ou não), pedido one-shot já pago, ids de pedido/assinatura
 * existentes e estado de cancelamento. Devolve sempre o mesmo shape para
 * evitar `array_merge` na borda do controller.
 */
class ProductOwnershipFlags
{
    /**
     * @return array{
     *   already_subscribed: bool,
     *   subscription_cancelling: bool,
     *   subscription_period_end: ?string,
     *   already_owned: bool,
     *   existing_order_id: ?int,
     *   existing_subscription_id: ?int,
     * }
     */
    public function compute(?User $actor, Product $product): array
    {
        $defaults = [
            'already_subscribed'       => false,
            'subscription_cancelling'  => false,
            'subscription_period_end'  => null,
            'already_owned'            => false,
            'existing_order_id'        => null,
            'existing_subscription_id' => null,
        ];

        if (! $actor || $actor->isGuest()) {
            return $defaults;
        }

        if ($product->isSubscription()) {
            return array_merge($defaults, $this->subscriptionFlags($actor, $product));
        }
        return array_merge($defaults, $this->oneShotFlags($actor, $product));
    }

    /**
     * @return array<string,mixed>
     */
    protected function subscriptionFlags(User $actor, Product $product): array
    {
        $sub = Subscription::query()
            ->where('user_id', $actor->id)
            ->where('product_id', $product->id)
            ->whereNull('license_revoked_at')
            ->whereIn('status', [
                ...Subscription::ACTIVE_STATUSES,
                ...Subscription::GRACE_STATUSES,
            ])
            ->latest('id')
            ->first();
        if (! $sub) return [];
        return [
            'already_subscribed'       => true,
            'existing_subscription_id' => (int) $sub->id,
            'subscription_cancelling'  => (bool) $sub->cancel_at_period_end,
            'subscription_period_end'  => $sub->current_period_end?->toIso8601String(),
        ];
    }

    /**
     * @return array<string,mixed>
     */
    protected function oneShotFlags(User $actor, Product $product): array
    {
        $item = OrderItem::query()
            ->where('product_id', $product->id)
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->whereNull('license_revoked_at')
            ->whereDoesntHave('order.subscriptions', fn ($s) => $s
                ->where('product_id', $product->id)
                ->where('status', 'cancelled'))
            ->latest('id')
            ->first();
        if (! $item) return [];
        return [
            'already_owned'     => true,
            'existing_order_id' => (int) $item->order_id,
        ];
    }
}
