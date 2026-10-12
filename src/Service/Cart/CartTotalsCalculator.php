<?php

namespace Ramon\Marketplace\Service\Cart;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Support\Collection;
use Ramon\Marketplace\CartItem;

/**
 * Totais do carrinho a partir de itens já carregados: subtotal, frete (com
 * frete grátis acima do limite), desconto e repasse da taxa do Stripe.
 */
class CartTotalsCalculator
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {
    }

    /**
     * A fee do Stripe incide sobre o líquido (subtotal - desconto + frete).
     *
     * @param  Collection<int, CartItem> $items
     * @return array{subtotal: float, shipping: float, discount: float, stripe_fee: float, total: float|int, count: mixed}
     */
    public function calculate(Collection $items, float $discount = 0.0): array
    {
        $subtotal = 0.0;
        $shipping = 0.0;
        $hasPhysical = false;

        foreach ($items as $it) {
            if ($it->bundle_id && $it->bundle) {
                $subtotal += (float) $it->bundle->price * $it->quantity;
                continue;
            }
            if (!$it->product) {
                continue;
            }
            $subtotal += (float) $it->product->priceForLicense($it->selected_cycle, $it->license_type) * $it->quantity;
            if ($it->product->isPhysical()) {
                $hasPhysical = true;
                $shipping += (float) $it->product->shipping_cost * $it->quantity;
            }
        }

        $freeOver = (float) $this->settings->get('marketplace.free_shipping_over', 0);
        if ($hasPhysical && $freeOver > 0 && $subtotal >= $freeOver) {
            $shipping = 0.0;
        }
        if (!$hasPhysical) {
            $shipping = 0.0;
        }

        $stripeFee = $this->stripeFee(max(0.0, $subtotal - $discount + $shipping));
        $total = round($subtotal - $discount + $shipping + $stripeFee, 2);

        return [
            'subtotal'   => round($subtotal, 2),
            'shipping'   => round($shipping, 2),
            'discount'   => round($discount, 2),
            'stripe_fee' => round($stripeFee, 2),
            'total'      => max(0, $total),
            'count'      => $items->sum('quantity'),
        ];
    }

    /**
     * Taxa repassada ao comprador, calculada "por dentro" para que o lojista
     * receba o líquido cheio depois que o Stripe descontar a própria fee.
     */
    protected function stripeFee(float $net): float
    {
        if ($net <= 0
            || !(bool) $this->settings->get('marketplace.stripe_fee_passthrough', false)
            || !(bool) $this->settings->get('marketplace.stripe_enabled', false)) {
            return 0.0;
        }

        $pct   = (float) $this->settings->get('marketplace.stripe_fee_percent', 3.99) / 100;
        $fixed = (float) $this->settings->get('marketplace.stripe_fee_fixed', 0.40);
        if ($pct > 0 && $pct < 1) {
            return round((($net + $fixed) / (1 - $pct)) - $net, 2);
        }
        return round($fixed, 2);
    }
}
