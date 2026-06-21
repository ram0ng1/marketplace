<?php

namespace Ramon\Marketplace\Service\Composer;

use Laminas\Diactoros\Response\TextResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\Subscription;

/**
 * Gates de acesso ao download via Composer: ownership do `OrderItem`,
 * estado de pagamento/cancelamento, revogação de licença, tipo de produto
 * e situação da assinatura quando aplicável. Devolve `null` quando o
 * download pode prosseguir; caso contrário um `TextResponse` pronto para
 * o controller propagar.
 */
class ComposerDownloadGate
{
    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    public function authorize(OrderItem $item, PackageToken $token): ?ResponseInterface
    {
        if ($item->order?->user_id !== $token->user_id) {
            $this->logger->warning('[marketplace] composer download: ownership mismatch', [
                'order_item_id'    => $item->id,
                'order_user_id'    => $item->order?->user_id,
                'token_user_id'    => $token->user_id,
            ]);
            return new TextResponse('Forbidden', 403);
        }
        if ($item->order->payment_status !== 'paid') {
            $this->logger->info('[marketplace] composer download: order not paid', [
                'order_item_id'  => $item->id,
                'payment_status' => $item->order->payment_status,
            ]);
            return new TextResponse('Payment required', 402);
        }
        if (in_array($item->order->status, ['Cancelled', 'Refunded'], true)) {
            $this->logger->info('[marketplace] composer download: order cancelled/refunded', [
                'order_item_id' => $item->id,
                'order_status'  => $item->order->status,
            ]);
            return new TextResponse('Order cancelled', 410);
        }
        if ($item->license_revoked_at) {
            $this->logger->info('[marketplace] composer download: item license revoked', [
                'order_item_id' => $item->id,
            ]);
            return new TextResponse('License revoked', 410);
        }
        if ($item->product_type !== 'digital' || ! $item->product?->digital || ! $item->product->package_name) {
            $this->logger->info('[marketplace] composer download: not a composer package', [
                'order_item_id' => $item->id,
                'product_type'  => $item->product_type,
                'has_digital'   => $item->product?->digital ? true : false,
                'package_name'  => $item->product?->package_name,
            ]);
            return new TextResponse('Not a package', 422);
        }

        if ($item->product->isSubscription() && ! $this->hasActiveSubscription($item, $token)) {
            $this->logger->info('[marketplace] composer download: subscription inactive', [
                'order_item_id' => $item->id,
                'product_id'    => $item->product_id,
                'user_id'       => $token->user_id,
            ]);
            return new TextResponse('Subscription inactive', 402);
        }

        return null;
    }

    protected function hasActiveSubscription(OrderItem $item, PackageToken $token): bool
    {
        return Subscription::where('user_id', $token->user_id)
            ->where('product_id', $item->product_id)
            ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
            ->exists();
    }
}
