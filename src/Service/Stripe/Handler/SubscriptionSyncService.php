<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\PlanAccessService;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\StripeCompat;
use Ramon\Marketplace\Subscription;
use Stripe\Event;

/**
 * Ciclo de vida da assinatura: sincroniza o estado local a partir dos eventos
 * customer.subscription.* e invoice.* da Stripe, reconcilia os grupos de plano
 * (tier) do comprador e dispara os webhooks de plano (renewed/payment_failed).
 * O upsert e o sync de grupo também são reusados pelo fulfillment de checkout
 * (assinatura nova nasce junto do pedido).
 */
class SubscriptionSyncService
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected PlanAccessService $plans,
        protected LoggerInterface $logger,
    ) {}

    public function handleSync(Event $event): void
    {
        $sub = $event->data->object;
        $local = $this->upsertFromObject($sub);
        // Assinatura ativou/mudou de status -> reconcilia o grupo do plano.
        $this->syncPlanGroups($local?->user_id);
    }

    public function handleDeleted(Event $event): void
    {
        $sub = $event->data->object;
        $local = Subscription::where('stripe_subscription_id', $sub->id ?? '')->first();
        if (! $local) return;
        $local->status = 'cancelled';
        $local->ended_at = Carbon::now();
        $local->save();
        // Assinatura cancelada -> revoga o grupo do plano (se nao houver outra
        // posse ativa que o mantenha).
        $this->syncPlanGroups($local->user_id);
    }

    public function handleInvoicePaid(Event $event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = StripeCompat::invoiceSubscriptionId($invoice);
        if (! $stripeSubId) return;
        $sub = null;
        try {
            $sub = $this->upsertFromStripe($stripeSubId);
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

    public function handleInvoiceFailed(Event $event): void
    {
        $invoice = $event->data->object;
        $stripeSubId = StripeCompat::invoiceSubscriptionId($invoice);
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

    /**
     * Reconcilia os grupos de plano (tier) do comprador após uma mudança de
     * estado (pagamento ou ciclo de assinatura). Idempotente.
     */
    public function syncPlanGroups(?int $userId): void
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

    public function upsertFromStripe(string $stripeSubId, ?Order $order = null): ?Subscription
    {
        $fresh = $this->stripe->retrieveSubscription($stripeSubId);
        return $this->upsertFromObject($fresh, $order);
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

    /**
     * Cria/atualiza a Subscription local a partir do objeto Stripe (webhook
     * assinado ou API retrieveSubscription). O array `$data` é uma allowlist
     * server-side de colunas — derivada do objeto Stripe e da resolução de
     * user/product, NUNCA do corpo da request — aplicada via setAttribute. Não
     * usa fill()/create() com input do cliente (§7).
     */
    public function upsertFromObject($obj, ?Order $order = null): ?Subscription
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
            'current_period_start'   => ($ts = StripeCompat::periodStart($obj)) ? Carbon::createFromTimestamp($ts) : null,
            'current_period_end'     => ($te = StripeCompat::periodEnd($obj))   ? Carbon::createFromTimestamp($te) : null,
            'started_at'             => $local?->started_at ?? (isset($obj->start_date) ? Carbon::createFromTimestamp($obj->start_date) : Carbon::now()),
            'ended_at'               => in_array($status, ['canceled', 'cancelled', 'incomplete_expired']) ? Carbon::now() : null,
            'last_error'             => null,
        ];
        if ($data['status'] === 'canceled') $data['status'] = 'cancelled';

        if (! $local) {
            $local = new Subscription();
            $product = Product::find($productId);
            $needsLicense = $product && $product->type !== 'service';
            if ($needsLicense) {
                $data['license_key'] = Subscription::generateLicenseKey();
            }
        }
        foreach ($data as $column => $value) {
            $local->setAttribute($column, $value);
        }
        $local->save();

        return $local;
    }
}
