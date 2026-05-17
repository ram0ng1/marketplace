<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\User\User;
use Illuminate\Database\ConnectionInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductInvite;

class OrderFactory
{
    public function __construct(protected ConnectionInterface $db) {}

    public function createGrantOrder(
        User $user,
        Product $product,
        ?ProductInvite $invite = null,
        ?int $grantedByUserId = null,
        int $trialDays = 0,
    ): array {
        $existing = $this->findActiveOrder($user, $product);
        if ($existing) {
            return ['order' => $existing, 'created' => false, 'duplicate' => true];
        }

        $now = Carbon::now();
        $isComposerOrDigitalWithLicense = $product->isDigital() && $product->package_name && ! $product->isSubscription();
        $expiresAt = $trialDays > 0 ? $now->copy()->addDays($trialDays) : null;

        $note = match (true) {
            $grantedByUserId !== null && $trialDays > 0 =>
                sprintf('Trial de %d dias concedido pelo admin user_id=%d', $trialDays, $grantedByUserId),
            $grantedByUserId !== null =>
                sprintf('Acesso de cortesia concedido pelo admin user_id=%d', $grantedByUserId),
            $invite !== null && $trialDays > 0 =>
                sprintf('Trial de %d dias via invite #%d', $trialDays, $invite->id),
            $invite !== null =>
                sprintf('Reclamado via invite #%d', $invite->id),
            default => null,
        };

        $order = Order::create([
            'user_id'        => $user->id,
            'reference'      => Order::generateReference(),
            'full_name'      => $user->display_name ?? $user->username,
            'email'          => $user->email,
            'currency'       => 'BRL',
            'subtotal'       => 0,
            'shipping_cost'  => 0,
            'discount_total' => 0,
            'total'          => 0,
            'invite_id'      => $invite?->id,
            'payment_method' => 'grant',
            'payment_status' => 'pending',
            'status'         => 'Pending',
            'notes'          => $note,
        ]);

        OrderItem::create([
            'order_id'       => $order->id,
            'product_id'     => $product->id,
            'product_name'   => $product->name,
            'product_type'   => $product->type,
            'quantity'       => 1,
            'price'          => 0,
            'download_count' => 0,
            'download_limit' => $product->isDigital()
                ? (int) ($product->digital?->download_limit ?? 5)
                : 0,
            'license_key'    => $isComposerOrDigitalWithLicense
                ? OrderItem::generateLicenseKey()
                : null,
            'expires_at'     => $expiresAt,
        ]);

        $order->payment_status = 'paid';
        $order->status         = $product->isPhysical() ? 'Processing' : 'Delivered';
        $order->paid_at        = $now;
        $order->delivered_at   = $product->isPhysical() ? null : $now;
        $order->save();

        return ['order' => $order->fresh(), 'created' => true, 'duplicate' => false];
    }

    public function findActiveOrder(User $user, Product $product): ?Order
    {
        $item = OrderItem::query()
            ->where('product_id', $product->id)
            ->whereNull('license_revoked_at')
            ->whereHas('order', fn ($q) => $q
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('status', ['Cancelled', 'Refunded']))
            ->latest('id')
            ->first();
        return $item?->order;
    }
}
