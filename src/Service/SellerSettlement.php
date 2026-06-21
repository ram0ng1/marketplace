<?php

namespace Ramon\Marketplace\Service;

use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\MarketplacePayout;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Seller;

/**
 * Liquidação do split multivendedor (F1). Para um pedido pago, calcula a
 * comissão da plataforma por item (100% server-side), grava o snapshot em
 * order_items e cria UM Transfer por vendedor (separate charges & transfers)
 * — fora da transação travada do webhook, idempotente por (pedido, vendedor)
 * via UNIQUE em marketplace_payouts + idempotency-key do Stripe. Vendedor sem
 * payouts liberados fica `held` e é reprocessado no account.updated.
 */
class SellerSettlement
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
    ) {}

    public function settle(Order $order): void
    {
        if (! $order->isPaid()) {
            return;
        }

        /** @var Collection<int, OrderItem> $items */
        $items = OrderItem::query()
            ->where('order_id', (int) $order->id)
            ->whereNotNull('seller_id')
            ->get();
        if ($items->isEmpty()) {
            return;
        }

        /** @var array<int, list<OrderItem>> $bySeller */
        $bySeller = [];
        foreach ($items as $item) {
            $bySeller[(int) $item->seller_id][] = $item;
        }

        $globalRate = $this->globalRate();

        foreach ($bySeller as $sellerId => $sellerItems) {
            $seller = Seller::query()->find($sellerId);
            if ($seller === null) {
                continue;
            }
            $this->settleSeller($order, $seller, $sellerItems, $globalRate);
        }
    }

    protected function globalRate(): float
    {
        return max(0.0, min(100.0, (float) $this->settings->get('marketplace.commission_percent', 10)));
    }

    protected function rateFor(Seller $seller, float $globalRate): float
    {
        return $seller->commission_rate !== null
            ? max(0.0, min(100.0, (float) $seller->commission_rate))
            : $globalRate;
    }

    /**
     * @param list<OrderItem> $items
     */
    protected function settleSeller(Order $order, Seller $seller, array $items, float $globalRate): void
    {
        $rate = $this->rateFor($seller, $globalRate);

        $sellerTotal = 0.0;
        $feeTotal = 0.0;
        foreach ($items as $item) {
            $itemTotal = round((float) $item->price * (int) $item->quantity, 2);
            $fee = round($itemTotal * $rate / 100, 2);
            $net = round($itemTotal - $fee, 2);
            $item->application_fee_amount = (string) $fee;
            $item->seller_amount = (string) $net;
            $item->save();
            $sellerTotal = round($sellerTotal + $net, 2);
            $feeTotal = round($feeTotal + $fee, 2);
        }

        $payout = MarketplacePayout::query()->firstOrNew([
            'order_id'  => (int) $order->id,
            'seller_id' => (int) $seller->id,
        ]);
        if ($payout->status === MarketplacePayout::STATUS_PAID) {
            return;
        }
        $payout->amount = $sellerTotal;
        $payout->application_fee_amount = $feeTotal;
        $payout->currency = (string) $order->currency;

        if (! $seller->canReceivePayouts()) {
            $payout->status = MarketplacePayout::STATUS_HELD;
            $payout->save();
            return;
        }

        $this->transfer($order, $seller, $items, $payout, $sellerTotal);
    }

    /**
     * @param list<OrderItem> $items
     */
    protected function transfer(Order $order, Seller $seller, array $items, MarketplacePayout $payout, float $amount): void
    {
        if ($amount <= 0) {
            $payout->status = MarketplacePayout::STATUS_PAID;
            $payout->save();
            return;
        }

        $accountId = (string) $seller->stripe_account_id;
        if ($accountId === '') {
            $payout->status = MarketplacePayout::STATUS_HELD;
            $payout->save();
            return;
        }

        try {
            // Charge de origem do pedido — obrigatória como source_transaction
            // para Transfers a contas no Brasil (Stripe recusa sem ela).
            $sourceTransaction = $this->stripe->chargeIdForPaymentIntent($order->stripe_payment_intent);

            // Idempotency-key inclui um hash dos parâmetros: retentativa com os
            // MESMOS dados é deduplicada pelo Stripe (sem repasse duplo), mas se
            // os parâmetros mudam (ex.: correção que passa a enviar a charge), a
            // key muda e a retentativa não colide com a tentativa antiga.
            $idempotencyKey = 'transfer-order-'.$order->id.'-seller-'.$seller->id
                .'-'.substr(hash('sha256', $amount.'|'.$accountId.'|'.(string) $sourceTransaction), 0, 12);

            $transferId = $this->stripe->createTransfer(
                $amount,
                $accountId,
                (string) $order->reference,
                $idempotencyKey,
                ['order_id' => (string) $order->id, 'seller_id' => (string) $seller->id],
                $sourceTransaction,
            );
            $payout->stripe_transfer_id = $transferId;
            $payout->status = $transferId ? MarketplacePayout::STATUS_PAID : MarketplacePayout::STATUS_FAILED;
            $payout->error = $transferId ? null : 'no_transfer_id';
            $payout->save();

            if ($transferId !== null) {
                foreach ($items as $item) {
                    $item->stripe_transfer_id = $transferId;
                    $item->save();
                }
            }
        } catch (\Throwable $e) {
            $payout->status = MarketplacePayout::STATUS_FAILED;
            $payout->error = mb_substr($e->getMessage(), 0, 1000);
            $payout->save();
            $this->logger->error('[marketplace] seller transfer failed: '.$e->getMessage(), [
                'order_id'  => $order->id,
                'seller_id' => $seller->id,
            ]);
        }
    }

    /**
     * Reprocessa repasses retidos quando a conta do vendedor libera payouts
     * (disparado pelo webhook account.updated).
     */
    public function retryHeldForSeller(Seller $seller): void
    {
        if (! $seller->canReceivePayouts()) {
            return;
        }

        /** @var Collection<int, MarketplacePayout> $pending */
        $pending = MarketplacePayout::query()
            ->where('seller_id', (int) $seller->id)
            ->whereIn('status', [MarketplacePayout::STATUS_HELD, MarketplacePayout::STATUS_FAILED])
            ->get();

        foreach ($pending as $payout) {
            $order = Order::query()->find($payout->order_id);
            if ($order === null || ! $order->isPaid()) {
                continue;
            }

            /** @var Collection<int, OrderItem> $itemsCol */
            $itemsCol = OrderItem::query()
                ->where('order_id', (int) $order->id)
                ->where('seller_id', (int) $seller->id)
                ->get();

            $this->transfer($order, $seller, $itemsCol->all(), $payout, (float) $payout->amount);
        }
    }

    /**
     * Reverte os Transfers já feitos para um pedido (refund seller-aware) —
     * clawback do repasse quando o comprador é reembolsado. Se $orderItemId for
     * dado, reverte só o repasse do vendedor daquele item. Idempotente: só
     * toca repasses `paid` e marca `reversed`.
     */
    public function reverseForOrder(Order $order, ?int $orderItemId = null): void
    {
        $query = MarketplacePayout::query()
            ->where('order_id', (int) $order->id)
            ->where('status', MarketplacePayout::STATUS_PAID)
            ->whereNotNull('stripe_transfer_id');

        if ($orderItemId !== null) {
            $sellerId = OrderItem::query()->whereKey($orderItemId)->value('seller_id');
            if ($sellerId === null) {
                return;
            }
            $query->where('seller_id', (int) $sellerId);
        }

        /** @var Collection<int, MarketplacePayout> $payouts */
        $payouts = $query->get();
        foreach ($payouts as $payout) {
            try {
                $this->stripe->reverseTransfer(
                    (string) $payout->stripe_transfer_id,
                    (float) $payout->amount,
                    'reverse-order-'.$order->id.'-seller-'.$payout->seller_id,
                );
                $payout->status = MarketplacePayout::STATUS_REVERSED;
                $payout->save();
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] transfer reversal failed: '.$e->getMessage(), [
                    'payout_id' => $payout->id,
                    'order_id'  => $order->id,
                ]);
            }
        }
    }
}
