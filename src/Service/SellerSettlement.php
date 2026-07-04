<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\MarketplacePayout;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Seller;

/**
 * Liquidação do split multivendedor (F1). Para um pedido pago, calcula a
 * comissão da plataforma por item (100% server-side), grava o snapshot em
 * order_items e cria UM Transfer por vendedor (separate charges & transfers)
 * — fora da transação travada do webhook, idempotente por (pedido, vendedor)
 * via UNIQUE em marketplace_payouts + idempotency-key do Stripe. Vendedor sem
 * payouts liberados fica `held` e é reprocessado no account.updated.
 *
 * Com o escrow ligado, o Transfer não sai na hora: o payout fica `held` com
 * release_at = paid_at + janela de reembolso, e o ReleaseHeldPayoutsCommand o
 * libera quando a janela vence. Reembolso na janela cancela o held (sem
 * clawback), evitando saldo negativo em conta Connect no Brasil.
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

        // Desconto que ESTE vendedor absorve: só quando o cupom do pedido é do
        // próprio vendedor (snapshot coupon_seller_id). Cupom da plataforma tem
        // coupon_seller_id null → nenhum vendedor absorve (a plataforma paga via
        // comissão, comportamento legado). Alocamos o desconto proporcional ao
        // peso de cada item para o snapshot per-item somar certo nos reembolsos.
        $grossTotal = 0.0;
        foreach ($items as $item) {
            $grossTotal = round($grossTotal + (float) $item->price * (int) $item->quantity, 2);
        }
        $sellerDiscount = ((int) $order->coupon_seller_id === (int) $seller->id)
            ? min((float) $order->discount_total, $grossTotal)
            : 0.0;

        $sellerTotal = 0.0;
        $feeTotal = 0.0;
        $allocated = 0.0;
        $items = array_values($items);
        $last = count($items) - 1;
        foreach ($items as $idx => $item) {
            $itemGross = round((float) $item->price * (int) $item->quantity, 2);

            if ($sellerDiscount > 0 && $grossTotal > 0) {
                $itemDiscount = $idx === $last
                    ? round($sellerDiscount - $allocated, 2)
                    : round($sellerDiscount * $itemGross / $grossTotal, 2);
                $allocated = round($allocated + $itemDiscount, 2);
            } else {
                $itemDiscount = 0.0;
            }

            $itemTotal = max(0.0, round($itemGross - $itemDiscount, 2));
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

        // Escrow: enquanto release_at está no futuro, o repasse fica retido — o
        // dinheiro só sai da conta plataforma depois da janela de reembolso, para
        // que um reembolso na janela nunca precise reverter um Transfer já feito.
        $releaseAt = $sellerTotal > 0 ? $this->escrowReleaseAt($order) : null;
        $payout->release_at = $releaseAt;

        if (($releaseAt !== null && $releaseAt->isFuture()) || ! $seller->canReceivePayouts()) {
            $payout->status = MarketplacePayout::STATUS_HELD;
            $payout->save();
            return;
        }

        $this->transfer($order, $seller, $items, $payout, $sellerTotal);
    }

    /**
     * Instante de liberação do repasse quando o escrow está ligado: paid_at do
     * pedido (ou agora, na falta dele) + a janela de reembolso. Devolve null
     * quando o escrow está desligado ou a janela é zero — repasse imediato,
     * comportamento legado.
     */
    protected function escrowReleaseAt(Order $order): ?Carbon
    {
        if (! (bool) $this->settings->get('marketplace.payout_escrow_enabled', '1')) {
            return null;
        }

        $days = (int) $this->settings->get('marketplace.refund_request_window_days', '14');
        if ($days <= 0) {
            return null;
        }

        $paidAt = $order->paid_at instanceof Carbon ? $order->paid_at : Carbon::now();

        return $paidAt->copy()->addDays($days);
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

        // Reivindicação atômica: quatro callers (release agendado, retry admin,
        // account.updated, refresh do Connect) podem ler o MESMO payout `held`
        // e disparar dois Transfers. A idempotency-key do Stripe só dedupe por
        // ~24h; um re-run tardio após um crash entre a chamada e o save() sairia
        // com a key já expirada = repasse duplo. Antes da chamada, transiciona
        // held/failed -> paying num UPDATE condicional e aborta se outro worker
        // já reivindicou. Payout novo (transfer imediato do settle) não passa por
        // aqui — não há concorrência antes do primeiro save.
        if ($payout->exists && in_array($payout->status, [MarketplacePayout::STATUS_HELD, MarketplacePayout::STATUS_FAILED], true)) {
            $claimed = MarketplacePayout::query()
                ->whereKey($payout->id)
                ->whereIn('status', [MarketplacePayout::STATUS_HELD, MarketplacePayout::STATUS_FAILED])
                ->update(['status' => MarketplacePayout::STATUS_PAYING]);
            if ($claimed !== 1) {
                return;
            }
            $payout->status = MarketplacePayout::STATUS_PAYING;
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
     * (disparado pelo webhook account.updated). Repasses ainda em escrow
     * (release_at no futuro) ou com reembolso em aberto ficam retidos — quem os
     * libera é o ReleaseHeldPayoutsCommand quando a janela vence.
     */
    public function retryHeldForSeller(Seller $seller): void
    {
        if (! $seller->canReceivePayouts()) {
            return;
        }

        $now = Carbon::now();

        /** @var Collection<int, MarketplacePayout> $pending */
        $pending = MarketplacePayout::query()
            ->where('seller_id', (int) $seller->id)
            ->whereIn('status', [MarketplacePayout::STATUS_HELD, MarketplacePayout::STATUS_FAILED])
            ->where(function ($q) use ($now) {
                $q->whereNull('release_at')->orWhere('release_at', '<=', $now);
            })
            ->get();

        foreach ($pending as $payout) {
            $order = Order::query()->find($payout->order_id);
            if ($order === null || ! $order->isPaid()) {
                continue;
            }
            if ($this->hasBlockingRefund($order, (int) $seller->id)) {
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
     * Libera um repasse retido cujo escrow venceu: só cria o Transfer se o pedido
     * segue pago (sem reembolso total), não há pedido de reembolso em aberto
     * tocando o vendedor e a conta já recebe payouts. Idempotente — um payout já
     * `paid` sai no early-return, e o transfer usa idempotency-key do Stripe.
     */
    public function releaseHeldPayout(MarketplacePayout $payout): void
    {
        if ($payout->status !== MarketplacePayout::STATUS_HELD) {
            return;
        }
        if ($payout->release_at !== null && $payout->release_at->isFuture()) {
            return;
        }

        $order = Order::query()->find($payout->order_id);
        if ($order === null || ! $order->isPaid()) {
            return;
        }
        if ($this->hasBlockingRefund($order, (int) $payout->seller_id)) {
            return;
        }

        $seller = Seller::query()->find($payout->seller_id);
        if ($seller === null || ! $seller->canReceivePayouts()) {
            return;
        }

        /** @var Collection<int, OrderItem> $itemsCol */
        $itemsCol = OrderItem::query()
            ->where('order_id', (int) $order->id)
            ->where('seller_id', (int) $seller->id)
            ->get();

        $this->transfer($order, $seller, $itemsCol->all(), $payout, (float) $payout->amount);
    }

    /**
     * Cancela repasses ainda retidos (held) de um pedido reembolsado: o dinheiro
     * nunca saiu da conta plataforma, então não há Transfer a reverter — só
     * marcamos como `cancelled` para que a liberação agendada e o retry manual
     * não o efetivem depois. Escopo por vendedor do item quando é reembolso por
     * item; senão, todos os retidos do pedido.
     */
    public function cancelHeldForOrder(Order $order, ?int $orderItemId = null): void
    {
        $query = MarketplacePayout::query()
            ->where('order_id', (int) $order->id)
            ->where('status', MarketplacePayout::STATUS_HELD);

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
            $payout->status = MarketplacePayout::STATUS_CANCELLED;
            $payout->save();
        }
    }

    /**
     * Há um pedido de reembolso ainda pendente ou já aprovado tocando este
     * vendedor — nesse caso o repasse não deve ser liberado. Reembolso por item
     * só bloqueia o vendedor daquele item; reembolso do pedido inteiro bloqueia
     * todos.
     */
    protected function hasBlockingRefund(Order $order, int $sellerId): bool
    {
        /** @var Collection<int, RefundRequest> $requests */
        $requests = RefundRequest::query()
            ->where('order_id', (int) $order->id)
            ->whereIn('status', [RefundRequest::STATUS_PENDING, RefundRequest::STATUS_APPROVED])
            ->get();

        foreach ($requests as $req) {
            if ($req->order_item_id === null) {
                return true;
            }
            $itemSellerId = OrderItem::query()->whereKey((int) $req->order_item_id)->value('seller_id');
            if ($itemSellerId !== null && (int) $itemSellerId === $sellerId) {
                return true;
            }
        }

        return false;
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
