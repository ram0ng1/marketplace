<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\GiftCardService;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\SellerSettlement;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\UserProvisioner;
use Stripe\Event;

/**
 * Fulfillment do checkout: cumpre o pedido quando a sessão da Stripe liquida
 * (checkout.session.completed / async_payment_succeeded) e cancela quando expira
 * ou falha (checkout.session.expired / async_payment_failed). Concentra o
 * pós-pagamento — cupom, gift card, claim de asset, ativações pendentes,
 * e-mail de boas-vindas, repasse ao vendedor e sync de grupo de plano.
 */
class CheckoutFulfillmentHandler
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected CouponService $coupons,
        protected MarketplaceMailer $mailer,
        protected AssetClaimer $assets,
        protected UserProvisioner $provisioner,
        protected CurrencyFormatter $currency,
        protected SellerSettlement $settlement,
        protected GiftCardService $giftCards,
        protected GiftCardActivator $giftCardActivator,
        protected SubscriptionSyncService $subscriptions,
        protected LoggerInterface $logger,
    ) {}

    public function handleCompleted(Event $event): void
    {
        $session = $event->data->object;

        // Compra de gift card sai por sessão dedicada (sem Order); o metadata
        // gift_card_id roteia a ativação e encerra aqui.
        $giftCardId = (int) ($session->metadata->gift_card_id ?? 0);
        if ($giftCardId > 0) {
            $this->giftCardActivator->activateFromSession($giftCardId, $session);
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
            $this->subscriptions->upsertFromStripe($result['stripe_sub_id'], $order);
        }
        $claimResult = $this->assets->claimForOrder($order);
        $this->handleClaimFailures($order, $claimResult['failures']);
        $provision = $this->provisioner->provisionFromOrder($order);
        $this->createPendingActivations($order);
        $this->notifyWelcome($order, $provision);
        $this->settleSellers($order);
        $this->subscriptions->syncPlanGroups($order->user_id);
    }

    public function handleFailed(Event $event): void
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

    protected function recordCouponIfAny(Order $order): void
    {
        if (! $order->coupon_code) return;
        $coupon = Coupon::where('code', strtoupper($order->coupon_code))->first();
        if ($coupon) $this->coupons->recordRedemption($coupon, $order);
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
}
