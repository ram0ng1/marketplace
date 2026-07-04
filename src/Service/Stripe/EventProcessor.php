<?php

namespace Ramon\Marketplace\Service\Stripe;

use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\GiftCardService;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\SellerSettlement;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Subscription;

/**
 * Processador dos eventos de webhook da Stripe. Despachado pelo
 * ProcessStripeEventJob (assíncrono); pode também ser invocado por uma
 * console command de re-processamento sem reentrar no pipeline da fila.
 */
class EventProcessor
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected CouponService $coupons,
        protected MarketplaceMailer $mailer,
        protected AssetClaimer $assets,
        protected UserProvisioner $provisioner,
        protected LicenseNotifier $notifier,
        protected CurrencyFormatter $currency,
        protected SellerSettlement $settlement,
        protected \Ramon\Marketplace\Service\PlanAccessService $plans,
        protected GiftCardService $giftCards,
    ) {}

    /**
     * Reconcilia os grupos de plano (tier) do comprador após uma mudança de
     * estado (pagamento ou ciclo de assinatura). Idempotente.
     */
    protected function syncPlanGroupsForUserId(?int $userId): void
    {
        if (! $userId) {
            return;
        }
        try {
            $this->plans->syncUser(\Flarum\User\User::query()->find($userId));
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] plan group sync failed: '.$e->getMessage(), [
                'user_id' => $userId,
            ]);
        }
    }

    public function process(\Stripe\Event $event): void
    {
        switch ($event->type) {
            case 'checkout.session.completed':
            case 'checkout.session.async_payment_succeeded':
                $this->handleSessionCompleted($event);
                break;

            case 'checkout.session.expired':
            case 'checkout.session.async_payment_failed':
                $this->handleSessionFailed($event);
                break;

            case 'customer.subscription.created':
            case 'customer.subscription.updated':
                $this->syncSubscription($event);
                break;

            case 'customer.subscription.deleted':
                $this->handleSubscriptionDeleted($event);
                break;

            case 'invoice.paid':
            case 'invoice.payment_succeeded':
                $this->handleInvoicePaid($event);
                break;

            case 'invoice.payment_failed':
                $this->handleInvoiceFailed($event);
                break;

            case 'account.updated':
                $this->handleAccountUpdated($event);
                break;

            case 'charge.dispute.created':
                $this->handleDisputeCreated($event);
                break;
        }
    }

    /**
     * Webhook de disputa/chargeback. F1+ usa separate charges & transfers, então
     * uma disputa não reverte o repasse ao vendedor automaticamente — alertamos
     * o operador para decidir o clawback (refund seller-aware) manualmente.
     */
    protected function handleDisputeCreated(\Stripe\Event $event): void
    {
        $dispute = $event->data->object;
        $this->logger->warning('[marketplace] charge dispute opened — review seller payout for clawback', [
            'dispute_id'     => $dispute->id ?? null,
            'charge'         => $dispute->charge ?? null,
            'amount'         => $dispute->amount ?? null,
            'reason'         => $dispute->reason ?? null,
            'payment_intent' => $dispute->payment_intent ?? null,
        ]);
    }

    protected function recordCouponIfAny(Order $order): void
    {
        if (! $order->coupon_code) return;
        $coupon = Coupon::where('code', strtoupper($order->coupon_code))->first();
        if ($coupon) $this->coupons->recordRedemption($coupon, $order);
    }

    /**
     * Ativa um gift card cuja sessão de compra liquidou (saldo + código +
     * e-mail). Só age em pagamento liquidado; o GiftCardService é idempotente.
     */
    protected function activateGiftCardFromSession(int $giftCardId, mixed $session): void
    {
        $paymentStatus = (string) ($session->payment_status ?? '');
        if (! in_array($paymentStatus, ['paid', 'no_payment_required'], true)) {
            return;
        }
        $card = GiftCard::query()->find($giftCardId);
        if ($card === null) {
            return;
        }

        // Defense-in-depth (paridade com o fulfillment de pedido): confere o
        // valor/moeda liquidado contra o valor de face do cartão antes de creditar
        // saldo. A sessão é construída server-side e o webhook é assinado, então
        // isto nunca deve divergir — mas se divergir, recusamos ativar em vez de
        // creditar um saldo errado.
        if ($paymentStatus === 'paid') {
            $reportedCents = (int) ($session->amount_total ?? 0);
            $expectedCents = $this->currency->toStripeAmount((float) $card->initial_amount);
            $reportedCurr  = strtolower((string) ($session->currency ?? ''));
            $cardCurr      = strtolower((string) $card->currency);
            if ($reportedCents !== $expectedCents || ($reportedCurr !== '' && $reportedCurr !== $cardCurr)) {
                $this->logger->error('[marketplace] gift card amount/currency mismatch — recuso ativar', [
                    'gift_card_id'   => $card->id,
                    'reported_cents' => $reportedCents,
                    'expected_cents' => $expectedCents,
                    'reported_curr'  => $reportedCurr,
                    'card_curr'      => $cardCurr,
                ]);
                return;
            }
        }

        $this->giftCards->activate($card);
    }

    protected function notifyWelcome(Order $order, ?array $provision = null): void
    {
        $alreadySent = NotificationLog::where('related_type', 'order')
            ->where('related_id', $order->id)
            ->where('type', 'welcome')
            ->where('status', 'sent')
            ->exists();
        if ($alreadySent) return;
        $resetUrl = $provision['reset_url'] ?? null;
        try { $this->mailer->sendWelcome($order, $resetUrl); } catch (\Throwable) {}
    }

    protected function handleSessionCompleted(\Stripe\Event $event): void
    {
        $session = $event->data->object;

        // Compra de gift card sai por sessão dedicada (sem Order); o metadata
        // gift_card_id roteia a ativação e encerra aqui.
        $giftCardId = (int) ($session->metadata->gift_card_id ?? 0);
        if ($giftCardId > 0) {
            $this->activateGiftCardFromSession($giftCardId, $session);
            return;
        }

        $ref = $session->client_reference_id ?? null;
        $sessionId = $session->id ?? null;

        $result = Order::query()->getConnection()->transaction(function () use ($event, $session, $ref, $sessionId) {
            $order = Order::where(function ($q) use ($ref, $sessionId) {
                $q->when($ref, fn ($qq) => $qq->where('reference', $ref))
                  ->orWhere('stripe_session_id', $sessionId);
            })
                ->lockForUpdate()
                ->first();
            if (! $order || $order->last_webhook_event_id === $event->id) {
                return null;
            }

            // Só cumprimos o pedido quando o pagamento realmente liquidou.
            // Métodos síncronos (cartão) chegam com payment_status='paid' já no
            // `checkout.session.completed`; métodos assíncronos (boleto/PIX/
            // transferência) chegam como 'unpaid' no envio do formulário — nesse
            // caso NÃO entregamos nem repassamos ao vendedor: ignoramos o evento
            // (sem gravar last_webhook_event_id) e deixamos o handler
            // `async_payment_succeeded` conceder o acesso quando os fundos
            // liquidarem, roteando por este mesmo código de fulfillment.
            $paymentStatus = (string) ($session->payment_status ?? '');
            if (! in_array($paymentStatus, ['paid', 'no_payment_required'], true)) {
                $this->logger->info('[marketplace] checkout session not settled — deferring fulfillment', [
                    'order_id'       => $order->id,
                    'reference'      => $order->reference,
                    'payment_status' => $paymentStatus,
                    'event_id'       => $event->id,
                ]);
                return null;
            }

            if ((float) $order->total > 0.0) {
                $reportedCents = (int) ($session->amount_total ?? 0);
                $expectedCents = $this->currency->toStripeAmount((float) $order->total);
                $reportedCurr  = strtolower((string) ($session->currency ?? ''));
                $orderCurr     = strtolower((string) $order->currency);
                if ($reportedCents !== $expectedCents || $reportedCurr !== $orderCurr) {
                    $this->logger->error('[marketplace] webhook amount/currency mismatch — refusing fulfillment', [
                        'order_id'         => $order->id,
                        'reference'        => $order->reference,
                        'reported_cents'   => $reportedCents,
                        'expected_cents'   => $expectedCents,
                        'reported_currency'=> $reportedCurr,
                        'order_currency'   => $orderCurr,
                        'event_id'         => $event->id,
                    ]);
                    return null;
                }
            }

            $mode = $session->mode ?? 'payment';
            $stripeSubId = null;

            if ($mode === 'subscription') {
                $stripeSubId = $session->subscription ?? null;
                $order->payment_method = 'stripe_subscription';
                $order->payment_status = 'paid';
                $order->status = 'Delivered';
                $order->paid_at = Carbon::now();
                $order->last_webhook_event_id = $event->id;
                $order->save();
            } else {
                $order->payment_status = 'paid';
                $order->status = $order->items()->where('product_type', 'physical')->exists() ? 'Processing' : 'Delivered';
                $order->paid_at = Carbon::now();
                $order->stripe_payment_intent = $session->payment_intent ?? null;
                $order->last_webhook_event_id = $event->id;
                $order->save();
            }

            $this->recordCouponIfAny($order);
            $this->giftCards->redeem($order);

            return ['order' => $order, 'mode' => $mode, 'stripe_sub_id' => $stripeSubId];
        });

        if (! $result) return;

        $order = $result['order'];
        if ($result['stripe_sub_id']) {
            $this->upsertSubscriptionFromStripe($result['stripe_sub_id'], $order);
        }
        $claimResult = $this->assets->claimForOrder($order);
        $this->handleClaimFailures($order, $claimResult['failures']);
        $provision = $this->provisioner->provisionFromOrder($order);
        $this->createPendingActivations($order);
        $this->notifyWelcome($order, $provision);
        $this->settleSellers($order);
        $this->syncPlanGroupsForUserId($order->user_id);
    }

    /**
     * Cria os repasses por vendedor APÓS o commit da transação travada do
     * fulfillment — chamadas Stripe nunca correm dentro do lock. O
     * SellerSettlement é idempotente, então a re-entrega de webhook não
     * duplica Transfer.
     */
    protected function settleSellers(Order $order): void
    {
        try {
            $this->settlement->settle($order);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] seller settlement failed: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }
    }

    /**
     * Webhook Connect: a conta do vendedor mudou de status. Atualiza as flags
     * charges/payouts e, se payouts liberou, reprocessa repasses retidos.
     */
    protected function handleAccountUpdated(\Stripe\Event $event): void
    {
        $account = $event->data->object;
        $accountId = $account->id ?? null;
        if (! is_string($accountId) || $accountId === '') {
            return;
        }

        $seller = Seller::query()->where('stripe_account_id', $accountId)->first();
        if (! $seller) {
            return;
        }

        $seller->charges_enabled = (bool) ($account->charges_enabled ?? false);
        $seller->payouts_enabled = (bool) ($account->payouts_enabled ?? false);
        $seller->save();

        if ($seller->canReceivePayouts()) {
            $this->settlement->retryHeldForSeller($seller);
        }
    }

    /**
     * Cria registros de ativação pendente para itens de serviço com
     * ativação manual. Espelha o bloco equivalente do OrderObserver —
     * necessário aqui porque o observer ignora pedidos Stripe (que são
     * finalizados exclusivamente por este processador).
     */
    protected function createPendingActivations(Order $order): void
    {
        try {
            $order->loadMissing('items.product');
            $hasManual = $order->items
                ->contains(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation);
            if ($hasManual) {
                OrderActivation::firstOrCreate(
                    ['order_id' => $order->id],
                    ['status'   => 'pending']
                );
            }
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] EventProcessor: activation create failed: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }
    }

    protected function handleClaimFailures(Order $order, array $failedItems): void
    {
        if (empty($failedItems)) return;

        $totalToRefund = 0.0;
        foreach ($failedItems as $item) {
            $totalToRefund += (float) $item->price * (int) $item->quantity;
        }
        $allFailed = count($failedItems) === $order->items()->count();

        $refunded = false;
        $refundId = null;
        if ($order->stripe_payment_intent && $totalToRefund > 0) {
            try {
                $refundId = $this->stripe->refundPaymentIntent(
                    $order->stripe_payment_intent,
                    $allFailed ? null : $totalToRefund,
                    'requested_by_customer',
                    'auto-pool-refund-order-'.$order->id,
                );
                $refunded = (bool) $refundId;
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] auto-refund for pool_exhausted failed: '.$e->getMessage(), [
                    'order_id'      => $order->id,
                    'amount'        => $totalToRefund,
                    'payment_intent'=> $order->stripe_payment_intent,
                ]);
            }
        }

        $revokedAt = Carbon::now();
        $failedIds = array_map(fn ($i) => $i->id, $failedItems);
        OrderItem::whereIn('id', $failedIds)->update([
            'download_limit'    => 0,
            'license_revoked_at' => $revokedAt,
        ]);
        // Mantém os objetos em memória coerentes para o e-mail de pool exaurido.
        foreach ($failedItems as $item) {
            $item->download_limit = 0;
            $item->license_revoked_at = $revokedAt;
            $item->syncOriginal();
        }

        if ($allFailed && $refunded) {
            $order->status = 'Refunded';
            $order->payment_status = 'refunded';
            $order->save();
        }

        try {
            $this->mailer->sendPoolExhausted($order, $failedItems, $refunded);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] sendPoolExhausted failed: '.$e->getMessage());
        }

        $this->logger->warning('[marketplace] pool exhausted on payment delivery', [
            'order_id'  => $order->id,
            'reference' => $order->reference,
            'items'     => array_map(fn ($i) => ['id' => $i->id, 'product' => $i->product_name], $failedItems),
            'refund_id' => $refundId,
            'refunded'  => $refunded,
        ]);
    }

    protected function handleSessionFailed(\Stripe\Event $event): void
    {
        $session = $event->data->object;
        $order = Order::where('stripe_session_id', $session->id ?? '')->first();
        if (! $order || $order->last_webhook_event_id === $event->id) return;

        $order->payment_status = 'failed';
        $order->status = 'Cancelled';
        $order->cancelled_at = Carbon::now();
        $order->last_webhook_event_id = $event->id;
        $order->save();

        if ($order->coupon_code) {
            $coupon = Coupon::where('code', strtoupper($order->coupon_code))->first();
            if ($coupon) {
                $this->coupons->releaseReservation($coupon);
            }
        }
    }

    protected function syncSubscription(\Stripe\Event $event): void
    {
        $sub = $event->data->object;
        $local = $this->upsertSubscriptionFromObject($sub);
        // Assinatura ativou/mudou de status -> reconcilia o grupo do plano.
        $this->syncPlanGroupsForUserId($local?->user_id);
    }

    protected function handleSubscriptionDeleted(\Stripe\Event $event): void
    {
        $sub = $event->data->object;
        $local = Subscription::where('stripe_subscription_id', $sub->id ?? '')->first();
        if (! $local) return;
        $local->status = 'cancelled';
        $local->ended_at = Carbon::now();
        $local->save();
        // Assinatura cancelada -> revoga o grupo do plano (se nao houver outra
        // posse ativa que o mantenha).
        $this->syncPlanGroupsForUserId($local->user_id);
    }

    protected function handleInvoicePaid(\Stripe\Event $event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = \Ramon\Marketplace\Service\StripeCompat::invoiceSubscriptionId($invoice);
        if (! $stripeSubId) return;
        $sub = null;
        try {
            $sub = $this->upsertSubscriptionFromStripe($stripeSubId);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] invoice.paid sync failed: '.$e->getMessage());
        }
        if ($sub) {
            $this->maybeAutoUnrevoke($sub);
            // Renovação bem-sucedida: dispara o webhook `renewed` do plano APÓS
            // o commit do upsert/unrevoke — nunca dentro de transação/lock
            // (§62/§56). Best-effort: falha de webhook não afeta o fulfillment.
            $this->firePlanLifecycleEvent($sub, 'renewed');
        }
    }

    /**
     * Dispara um evento de ciclo de vida do plano (renewed/payment_failed) para
     * a assinatura, resolvendo o usuário. Best-effort e fora de qualquer
     * transação/lock — uma falha de webhook nunca pode afetar o fulfillment.
     */
    protected function firePlanLifecycleEvent(Subscription $sub, string $event): void
    {
        try {
            $userId = (int) $sub->user_id;
            $productId = (int) $sub->product_id;
            if ($userId <= 0 || $productId <= 0) {
                return;
            }
            $this->plans->firePlanEvent(
                \Flarum\User\User::query()->find($userId),
                $productId,
                $event,
            );
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] plan lifecycle webhook failed: '.$e->getMessage(), [
                'subscription_id' => $sub->id,
                'event'           => $event,
            ]);
        }
    }

    protected function maybeAutoUnrevoke(Subscription $sub): void
    {
        if (! $sub->license_revoked_at) return;
        if ($sub->revoked_by_admin) return;
        if (! in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true)) return;

        $sub->license_revoked_at = null;
        $sub->ended_at = null;
        $sub->save();

        $this->logger->info('[marketplace] subscription auto-unrevoked after payment recovery', [
            'subscription_id' => $sub->id,
            'user_id'         => $sub->user_id,
            'product_id'      => $sub->product_id,
            'status'          => $sub->status,
        ]);

        try {
            $this->notifier->notifyRecheckAll($sub, 'reactivated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] auto-unrevoke recheck push failed: '.$e->getMessage());
        }
    }

    protected function handleInvoiceFailed(\Stripe\Event $event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = \Ramon\Marketplace\Service\StripeCompat::invoiceSubscriptionId($invoice);
        if (! $stripeSubId) return;

        $local = Subscription::where('stripe_subscription_id', $stripeSubId)->first();
        if (! $local) return;
        $local->status = 'past_due';
        $local->last_error = $invoice->billing_reason ?? 'payment_failed';
        $local->save();

        // Falha de pagamento: dispara o webhook `payment_failed` do plano APÓS o
        // save — nunca dentro de transação/lock (§62/§56). Best-effort.
        $this->firePlanLifecycleEvent($local, 'payment_failed');
    }

    protected function upsertSubscriptionFromStripe(string $stripeSubId, ?Order $order = null): ?Subscription
    {
        $fresh = $this->stripe->retrieveSubscription($stripeSubId);
        return $this->upsertSubscriptionFromObject($fresh, $order);
    }

    protected function upsertSubscriptionFromObject($obj, ?Order $order = null): ?Subscription
    {
        $stripeSubId = $obj->id ?? null;
        if (! $stripeSubId) return null;

        $local = Subscription::where('stripe_subscription_id', $stripeSubId)->first();

        if (! $local && $order) {
            $candidateProductId = $order->items->first()?->product_id;
            $local = Subscription::where('order_id', $order->id)
                ->whereNull('stripe_subscription_id')
                ->when($candidateProductId, fn ($q) => $q->where('product_id', $candidateProductId))
                ->first();
        }

        $userId = $local->user_id ?? null;
        $productId = $local->product_id ?? null;

        if (! $userId) {
            $userId = (int) ($obj->metadata->user_id ?? 0) ?: null;
        }
        if (! $productId) {
            $ids = (string) ($obj->metadata->product_ids ?? '');
            $parts = array_filter(explode(',', $ids));
            if ($parts) $productId = (int) $parts[0];
        }
        if ((! $userId || ! $productId) && $order) {
            $userId    = $userId    ?? $order->user_id;
            $orderItem = $order->items->first();
            $productId = $productId ?? ($orderItem?->product_id);
        }

        if (! $productId) {
            $priceId = $obj->items->data[0]->price->id ?? null;
            if ($priceId) {
                $p = Product::where('stripe_price_id', $priceId)
                    ->orWhere('stripe_price_id_yearly', $priceId)
                    ->first();
                if ($p) $productId = $p->id;
            }
        }

        if (! $userId || ! $productId) {
            $this->logger->warning('[marketplace] could not resolve user/product for subscription '.$stripeSubId);
            return null;
        }

        $priceId = $obj->items->data[0]->price->id ?? null;
        $status  = $obj->status ?? 'incomplete';

        $data = [
            'user_id'                => $userId,
            'product_id'             => $productId,
            'order_id'               => $local->order_id ?? $order?->id,
            'stripe_subscription_id' => $stripeSubId,
            'stripe_customer_id'     => $obj->customer ?? null,
            'stripe_price_id'        => $priceId,
            'status'                 => $status,
            'cancel_at_period_end'   => (bool) ($obj->cancel_at_period_end ?? false),
            'current_period_start'   => ($ts = \Ramon\Marketplace\Service\StripeCompat::periodStart($obj)) ? Carbon::createFromTimestamp($ts) : null,
            'current_period_end'     => ($te = \Ramon\Marketplace\Service\StripeCompat::periodEnd($obj))   ? Carbon::createFromTimestamp($te) : null,
            'started_at'             => $local?->started_at ?? (isset($obj->start_date) ? Carbon::createFromTimestamp($obj->start_date) : Carbon::now()),
            'ended_at'               => in_array($status, ['canceled', 'cancelled', 'incomplete_expired']) ? Carbon::now() : null,
            'last_error'             => null,
        ];
        if ($data['status'] === 'canceled') $data['status'] = 'cancelled';

        if ($local) {
            $local->fill($data)->save();
        } else {
            $product = Product::find($productId);
            $needsLicense = $product && $product->type !== 'service';
            if ($needsLicense) {
                $data['license_key'] = Subscription::generateLicenseKey();
            }
            $local = Subscription::create($data);
        }
        return $local;
    }
}
