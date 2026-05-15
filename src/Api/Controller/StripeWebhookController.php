<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Illuminate\Database\ConnectionInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Subscription;

class StripeWebhookController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
        protected CouponService $coupons,
        protected MarketplaceMailer $mailer,
        protected AssetClaimer $assets,
        protected UserProvisioner $provisioner,
        protected LicenseNotifier $notifier,
        protected ConnectionInterface $db,
        protected CurrencyFormatter $currency,
    ) {}

    protected function recordCouponIfAny(Order $order): void
    {
        if (! $order->coupon_code) return;
        // F-018: códigos guardados em upper, lookup pelo índice unique.
        $coupon = Coupon::where('code', strtoupper($order->coupon_code))->first();
        if ($coupon) $this->coupons->recordRedemption($coupon, $order);
    }

    protected function notifyWelcome(Order $order, ?array $provision = null): void
    {
        // Idempotência: o webhook do Stripe pode entregar tanto
        // `checkout.session.completed` quanto `async_payment_succeeded`
        // para o mesmo pedido — event_ids diferentes, mas o handler é o
        // mesmo. Sem este guard, mandamos welcome 2× para o mesmo
        // cliente. Checa via NotificationLog se já foi enviado.
        $alreadySent = \Ramon\Marketplace\NotificationLog::where('related_type', 'order')
            ->where('related_id', $order->id)
            ->where('type', 'welcome')
            ->where('status', 'sent')
            ->exists();
        if ($alreadySent) return;
        $resetUrl = $provision['reset_url'] ?? null;
        try { $this->mailer->sendWelcome($order, $resetUrl); } catch (\Throwable) {}
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $payload = (string) $request->getBody();
        $sigHeader = $request->getHeaderLine('Stripe-Signature');

        try {
            $event = $this->stripe->constructEvent($payload, $sigHeader);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe webhook invalid signature: '.$e->getMessage());
            return new JsonResponse(['error' => 'invalid_signature'], 400);
        }

        $type = $event->type;

        try {
            switch ($type) {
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
            }
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] stripe webhook handler failed: '.$e->getMessage(), [
                'event_type' => $type,
                'event_id'   => $event->id,
            ]);
        }

        return new JsonResponse(['received' => true]);
    }

    protected function handleSessionCompleted($event): void
    {
        $session = $event->data->object;
        $ref = $session->client_reference_id ?? null;
        $sessionId = $session->id ?? null;

        // Atomicidade + idempotência:
        // - lockForUpdate() serializa webhooks duplicados (Stripe pode entregar
        //   o mesmo evento 2x ou checkout.session.completed + async_payment_succeeded
        //   com event_ids diferentes mas mesmo order).
        // - Transação garante que o save() do order + recordCoupon() commitem
        //   juntos. Se falhar, rollback deixa last_webhook_event_id intocado e
        //   próximo retry do Stripe re-processa.
        // - Side effects externos (Stripe API, claim assets, provision user, email)
        //   ficam FORA da transação: claim já tem sua própria tx, provision é
        //   idempotente por email, email é best-effort.
        $result = $this->db->transaction(function () use ($event, $session, $ref, $sessionId) {
            // Disjunção agrupada explicitamente — sem o `where(function...)`
            // wrapping, qualquer `where()` adicionado depois desta linha
            // anexaria via AND/OR ambíguo (precedência implícita
            // `whereA AND whereB OR whereC` em vez do desejado
            // `whereA AND (whereB OR whereC)`). Ver F-012 do audit.
            $order = Order::where(function ($q) use ($ref, $sessionId) {
                $q->when($ref, fn ($qq) => $qq->where('reference', $ref))
                  ->orWhere('stripe_session_id', $sessionId);
            })
                ->lockForUpdate()
                ->first();
            if (! $order || $order->last_webhook_event_id === $event->id) {
                return null;
            }

            // Validação CRÍTICA de integridade financeira (CLAUDE.md §3):
            // sem isso, atacante racea o cart entre criação da sessão
            // Stripe e webhook delivery, fazendo o checkout com cart de
            // R$10 ser fulfillado depois que ele mudou o cart pra R$1000.
            // Comparação em CENTAVOS (int) pra evitar floating-point.
            // free orders (total=0, payment_method=grant) skipam validação
            // porque não passam por Stripe Checkout em primeiro lugar.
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
                    // NÃO marca paid, NÃO entrega assets, NÃO grava
                    // last_webhook_event_id — admin pode reconciliar
                    // manualmente ou Stripe pode retentar com valores
                    // corretos.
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
                $order->save(); // → observer: provision user (in-memory user_id)
            } else {
                $order->payment_status = 'paid';
                $order->status = $order->items()->where('product_type', 'physical')->exists() ? 'Processing' : 'Delivered';
                $order->paid_at = Carbon::now();
                $order->stripe_payment_intent = $session->payment_intent ?? null;
                $order->last_webhook_event_id = $event->id;
                $order->save();
            }

            $this->recordCouponIfAny($order);

            return ['order' => $order, 'mode' => $mode, 'stripe_sub_id' => $stripeSubId];
        });

        if (! $result) return; // já processado ou pedido não encontrado

        $order = $result['order'];
        if ($result['stripe_sub_id']) {
            $this->upsertSubscriptionFromStripe($result['stripe_sub_id'], $order);
        }
        $claimResult = $this->assets->claimForOrder($order);
        $this->handleClaimFailures($order, $claimResult['failures']);
        $provision = $this->provisioner->provisionFromOrder($order);
        $this->notifyWelcome($order, $provision);
    }

    /**
     * Pool zerou entre o pagamento e a entrega de pelo menos 1 item.
     * Tenta refund automático (parcial ou total) via Stripe PaymentIntent
     * e notifica o cliente. Marca os order_items como `delivery_status='out_of_stock'`
     * e o pedido (se TUDO falhou) como `Refunded`.
     */
    protected function handleClaimFailures(\Ramon\Marketplace\Order $order, array $failedItems): void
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
                // Idempotency key estável por order — retry de webhook na
                // mesma order não duplica o refund (Stripe retorna o original).
                // Inclui um discriminador "auto-pool" pra não colidir com
                // refunds manuais via DecideRefundRequestController, que usam
                // "refund-request-{id}" (CLAUDE.md §38.7).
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

        // Marca os items afetados — usa download_limit=0 e license_revoked_at
        // pra bloquear download caso o cliente tente.
        foreach ($failedItems as $item) {
            $item->download_limit = 0;
            $item->license_revoked_at = Carbon::now();
            $item->save();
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

    protected function handleSessionFailed($event): void
    {
        $session = $event->data->object;
        $order = Order::where('stripe_session_id', $session->id ?? '')->first();
        if (! $order || $order->last_webhook_event_id === $event->id) return;

        $order->payment_status = 'failed';
        $order->status = 'Cancelled';
        $order->cancelled_at = Carbon::now();
        $order->last_webhook_event_id = $event->id;
        $order->save();

        // Libera reservation do cupom (CLAUDE.md §38.4 / F-013).
        // Sem isso, checkout abandonado/expirado mantém `pending_reservations`
        // ocupado eternamente — slots do cap se esgotam por orders mortas.
        if ($order->coupon_code) {
            $coupon = Coupon::where('code', strtoupper($order->coupon_code))->first();
            if ($coupon) {
                $this->coupons->releaseReservation($coupon);
            }
        }
    }

    /**
     * Sincroniza a Subscription local a partir do objeto Stripe. Funciona
     * tanto para created quanto para updated (idempotente por stripe_sub_id).
     */
    protected function syncSubscription($event): void
    {
        $sub = $event->data->object;
        $this->upsertSubscriptionFromObject($sub);
    }

    protected function handleSubscriptionDeleted($event): void
    {
        $sub = $event->data->object;
        $local = Subscription::where('stripe_subscription_id', $sub->id ?? '')->first();
        if (! $local) return;
        $local->status = 'cancelled';
        $local->ended_at = Carbon::now();
        $local->save();
    }

    protected function handleInvoicePaid($event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = $invoice->subscription ?? null;
        if (! $stripeSubId) return;
        // Refetch subscription para pegar current_period_end atualizado
        $sub = null;
        try {
            $sub = $this->upsertSubscriptionFromStripe($stripeSubId);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] invoice.paid sync failed: '.$e->getMessage());
        }
        if ($sub) {
            $this->maybeAutoUnrevoke($sub);
        }
    }

    /**
     * Cliente regularizou pagamento (Stripe Customer Portal, retry de cartão,
     * etc.) depois que o SyncLicensesCommand já tinha revogado a licença
     * automaticamente por non-payment. Sem este reverso, Stripe mostra
     * `active` mas a extensão segue desativada — exigia admin reativar
     * manualmente.
     *
     * Só desfaz revogação automática (revoked_by_admin=false). Decisão
     * humana — refund manual, /admin/licenses/revoke — fica preservada e
     * exige admin desfazer explicitamente via ReactivateSubscriptionController.
     */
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

        // Push imediato pra extensão re-habilitar sem esperar TTL do cache.
        try {
            $this->notifier->notifyRecheckAll($sub, 'reactivated');
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] auto-unrevoke recheck push failed: '.$e->getMessage());
        }
    }

    protected function handleInvoiceFailed($event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = $invoice->subscription ?? null;
        if (! $stripeSubId) return;

        $local = Subscription::where('stripe_subscription_id', $stripeSubId)->first();
        if (! $local) return;
        $local->status = 'past_due';
        $local->last_error = $invoice->billing_reason ?? 'payment_failed';
        $local->save();
    }

    /**
     * Busca a assinatura atual no Stripe e faz upsert local.
     * Se $order for fornecido, usa-o para descobrir user_id/product_id na 1ª criação.
     */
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

        // Adopt: o OrderObserver pode ter criado uma Subscription "placeholder"
        // (sem stripe_subscription_id) quando o Order virou paid. Antes de
        // criar uma NOVA aqui, adoptamos a placeholder por (order_id, product_id)
        // pra evitar duplicar em /my/subscriptions. Sem isso, o webhook chega
        // depois e cria uma 2ª linha pro mesmo serviço.
        if (! $local && $order) {
            $candidateProductId = $order->items->first()?->product_id;
            $local = Subscription::where('order_id', $order->id)
                ->whereNull('stripe_subscription_id')
                ->when($candidateProductId, fn ($q) => $q->where('product_id', $candidateProductId))
                ->first();
        }

        // Tentar resolver user/product a partir do metadata ou da Order
        $userId = $local->user_id ?? null;
        $productId = $local->product_id ?? null;

        if (! $userId) {
            $userId = (int) ($obj->metadata->user_id ?? 0) ?: null;
        }
        if (! $productId) {
            // Se metadata.product_ids (csv), pegamos o primeiro
            $ids = (string) ($obj->metadata->product_ids ?? '');
            $parts = array_filter(explode(',', $ids));
            if ($parts) $productId = (int) $parts[0];
        }
        if ((! $userId || ! $productId) && $order) {
            $userId    = $userId    ?? $order->user_id;
            $orderItem = $order->items->first();
            $productId = $productId ?? ($orderItem?->product_id);
        }

        // Última tentativa: derivar do Price → encontra produto que usa esse Price.
        // Verifica TANTO stripe_price_id (mensal/default) QUANTO stripe_price_id_yearly,
        // porque produtos com dual-billing têm dois prices e o cliente pode ter
        // assinado o anual.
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
            'current_period_start'   => isset($obj->current_period_start) ? Carbon::createFromTimestamp($obj->current_period_start) : null,
            'current_period_end'     => isset($obj->current_period_end)   ? Carbon::createFromTimestamp($obj->current_period_end)   : null,
            'started_at'             => $local?->started_at ?? (isset($obj->start_date) ? Carbon::createFromTimestamp($obj->start_date) : Carbon::now()),
            'ended_at'               => in_array($status, ['canceled', 'cancelled', 'incomplete_expired']) ? Carbon::now() : null,
            'last_error'             => null,
        ];
        // Normalização: 'canceled' (Stripe) → 'cancelled' (nosso estilo)
        if ($data['status'] === 'canceled') $data['status'] = 'cancelled';

        if ($local) {
            $local->fill($data)->save();
        } else {
            // Serviço (SaaS externo) NÃO precisa de license_key — é só um
            // registro de assinatura para controle interno. A entrega do
            // acesso acontece fora do Flarum (plataforma externa do vendor).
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
