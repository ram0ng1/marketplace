<?php

namespace Ramon\Marketplace\Service\Checkout;

use Flarum\User\User;
use Illuminate\Support\Collection;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\CurrencyFormatter;

/**
 * Cria Order + OrderItems (incluindo expansão de bundle e pool unique_per_buyer)
 * + ActivationValues numa única transação. Toda falha → rollback total.
 *
 * Conexão obtida via `Order::query()->getConnection()` em vez de injetar
 * `ConnectionInterface` direto — `Order` é a model âncora da transação
 * (todas as outras tabelas têm FK para `marketplace_orders`), e a query
 * builder não precisa de rows existentes para devolver o connection
 * handler. Convenção Flarum §10 mantida.
 */
class CheckoutOrderBuilder
{
    public function __construct(
        protected CurrencyFormatter $currency,
    ) {}

    /**
     * @param Collection<int,\Ramon\Marketplace\CartItem> $items
     * @param Collection<int,ActivationField> $checkoutFields
     * @param array<int,string> $activationValuesByField
     */
    public function build(
        Collection $items,
        array $billing,
        string $notes,
        array $totals,
        ?Coupon $coupon,
        float $discountAmount,
        ?string $giftCardCode,
        float $giftApplied,
        Collection $checkoutFields,
        array $activationValuesByField,
        ?User $actor,
        ?\DateTimeInterface $ageConfirmedAt = null,
        ?string $ageConfirmedIp = null,
    ): Order {
        return Order::query()->getConnection()->transaction(function () use (
            $items, $billing, $notes, $totals, $coupon, $discountAmount,
            $giftCardCode, $giftApplied,
            $checkoutFields, $activationValuesByField, $actor,
            $ageConfirmedAt, $ageConfirmedIp
        ): Order {
            $order = Order::create([
                'user_id'        => ($actor && ! $actor->isGuest()) ? $actor->id : null,
                'reference'      => Order::generateReference(),
                'full_name'      => $billing['full_name'] ?? null,
                'email'          => $billing['email']     ?? ($actor->email ?? null),
                'phone'          => $billing['phone']     ?? null,
                'address1'       => $billing['address1']  ?? null,
                'address2'       => $billing['address2']  ?? null,
                'city'           => $billing['city']      ?? null,
                'postcode'       => $billing['postcode']  ?? null,
                'country'        => $billing['country']   ?? null,
                'notes'          => $notes,
                'currency'       => $this->currency->code(),
                'coupon_code'      => $coupon?->code,
                'discount_total'   => $discountAmount,
                'coupon_seller_id' => $coupon?->seller_id,
                'gift_card_code'   => $giftCardCode,
                'gift_applied'     => $giftApplied,
                'subtotal'       => $totals['subtotal'],
                'shipping_cost'  => $totals['shipping'],
                'total'          => $totals['total'],
                'payment_method' => 'stripe',
                'payment_status' => 'pending',
                'status'         => 'Pending',
                'age_confirmed_at' => $ageConfirmedAt,
                'age_confirmed_ip' => $ageConfirmedIp,
            ]);

            foreach ($items as $it) {
                if ($it->bundle_id && $it->bundle) {
                    $this->expandBundle($order, $it);
                    continue;
                }
                if (! $it->product) continue;
                $this->createItem($order, $it);
            }

            if ($checkoutFields->isNotEmpty()) {
                $this->persistActivationValues($order, $checkoutFields, $activationValuesByField);
            }

            return $order;
        });
    }

    protected function expandBundle(Order $order, \Ramon\Marketplace\CartItem $cartItem): void
    {
        $bundle = $cartItem->bundle;
        $bundle->loadMissing('products');
        $children = $bundle->products;
        if ($children->isEmpty()) return;

        $bundleUnit = (float) $bundle->price;
        $listSum    = (float) $children->sum(fn ($p) => $p->price * $p->pivot->quantity);
        $allocated  = 0.0;
        $childArr   = $children->all();

        foreach ($childArr as $idx => $p) {
            $share = $listSum > 0
                ? round(($p->price * $p->pivot->quantity / $listSum) * $bundleUnit, 2)
                : round($bundleUnit / count($childArr), 2);

            if ($idx === count($childArr) - 1) {
                $share = round($bundleUnit - $allocated, 2);
            } else {
                $allocated += $share;
            }

            OrderItem::create([
                'order_id'       => $order->id,
                'product_id'     => $p->id,
                'seller_id'      => $p->seller_id,
                'product_name'   => $p->name,
                'product_type'   => $p->type,
                'bundle_id'      => $bundle->id,
                'bundle_name'    => $bundle->name,
                'quantity'       => $cartItem->quantity * (int) $p->pivot->quantity,
                'price'          => $share,
                'download_count' => 0,
                'download_limit' => $p->isDigital()
                    ? (int) ($p->digital?->download_limit ?? 5)
                    : 0,
                'license_key'    => ($p->isDigital() && $p->package_name && ! $p->isSubscription())
                    ? OrderItem::generateLicenseKey()
                    : null,
            ]);

            if ($p->isPhysical()) {
                $this->reserveStock($p, (int) $cartItem->quantity * (int) $p->pivot->quantity);
            }
        }
    }

    protected function createItem(Order $order, \Ramon\Marketplace\CartItem $cartItem): void
    {
        $product = $cartItem->product;

        $isUnique  = (bool) $product->isUniquePerBuyer();
        $rows      = $isUnique ? max(1, (int) $cartItem->quantity) : 1;
        $perRowQty = $isUnique ? 1 : (int) $cartItem->quantity;

        for ($i = 0; $i < $rows; $i++) {
            OrderItem::create([
                'order_id'       => $order->id,
                'product_id'     => $product->id,
                'seller_id'      => $product->seller_id,
                'product_name'   => $product->name,
                'product_type'   => $product->type,
                'quantity'       => $perRowQty,
                'price'          => $product->priceForLicense($cartItem->selected_cycle, $cartItem->license_type),
                'selected_cycle' => $cartItem->selected_cycle,
                'license_type'   => $cartItem->license_type,
                'download_count' => 0,
                'download_limit' => $product->isDigital()
                    ? (int) ($product->digital?->download_limit ?? 5)
                    : 0,
                'license_key'    => ($product->isDigital() && $product->package_name && ! $product->isSubscription())
                    ? OrderItem::generateLicenseKey()
                    : null,
            ]);
        }

        if ($product->isPhysical()) {
            $this->reserveStock($product, (int) $cartItem->quantity);
        }
    }

    /**
     * Reserva estoque físico de forma atômica: o `UPDATE ... WHERE stock >= N`
     * só decrementa se houver saldo, então duas compras concorrentes da última
     * unidade não levam o estoque a negativo (oversell). Saldo insuficiente
     * lança `CheckoutValidationException`, abortando a transação inteira do
     * pedido — o comprador recebe 409 em vez de um pedido inválido.
     */
    private function reserveStock(Product $product, int $needed): void
    {
        if ($needed < 1) {
            return;
        }

        $affected = Product::query()
            ->whereKey($product->getKey())
            ->where('stock', '>=', $needed)
            ->decrement('stock', $needed);

        if ($affected !== 1) {
            throw new CheckoutValidationException(
                ['error' => 'insufficient_stock', 'product' => $product->name],
                409
            );
        }
    }

    protected function persistActivationValues(
        Order $order,
        Collection $checkoutFields,
        array $activationValuesByField,
    ): void {
        $activation = OrderActivation::create([
            'order_id'    => $order->id,
            'status'      => 'pending',
            'admin_notes' => null,
        ]);
        foreach ($checkoutFields as $i => $f) {
            ActivationValue::create([
                'activation_id' => $activation->id,
                'field_id'      => $f->id,
                'label'         => $f->label,
                'value'         => trim((string) ($activationValuesByField[$f->id] ?? '')),
                'sort_order'    => $i,
            ]);
        }
    }
}
