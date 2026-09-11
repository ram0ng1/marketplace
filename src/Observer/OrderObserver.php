<?php

namespace Ramon\Marketplace\Observer;

use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\PlanAccessService;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Subscription;

class OrderObserver
{
    public function __construct(
        protected AssetClaimer $assets,
        protected LoggerInterface $logger,
        protected UserProvisioner $provisioner,
        protected MarketplaceMailer $mailer,
        protected PlanAccessService $plans,
    ) {}

    public function saved(Order $order): void
    {
        if (! $order->wasChanged('payment_status')) return;
        if ($order->payment_status !== 'paid') return;

        // Pedidos pagos via Stripe são finalizados pelo EventProcessor, que
        // orquestra claim/refund/provisionamento pós-commit — fora da
        // transação do webhook. Se este observer também rodasse, todos os
        // efeitos pós-pagamento seriam disparados duas vezes (e a primeira
        // vez de dentro de uma transação com lock de linha aberto). Este
        // observer cobre apenas pedidos não-Stripe (ativação manual /
        // lançados pelo admin).
        if (! empty($order->stripe_session_id)) return;

        try {
            $result = $this->assets->claimForOrder($order);
            if (! empty($result['failures'])) {
                $this->logger->warning('[marketplace] OrderObserver: pool claim had failures', [
                    'order_id'  => $order->id,
                    'reference' => $order->reference,
                    'failures'  => array_map(fn ($i) => $i->id, $result['failures']),
                ]);
            }
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] OrderObserver: claim failed: '.$e->getMessage(), [
                'order_id'  => $order->id,
                'reference' => $order->reference,
            ]);
        }

        $provision = null;
        try {
            $provision = $this->provisioner->provisionFromOrder($order);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] OrderObserver: provisioning failed: '.$e->getMessage(), [
                'order_id'  => $order->id,
                'reference' => $order->reference,
            ]);
        }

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
            $this->logger->warning('[marketplace] OrderObserver: activation create failed: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }

        try {
            $hasStripe = ! empty($order->stripe_session_id);
            foreach ($order->items as $it) {
                $product = $it->product;
                if (! $product) continue;
                $cycle = $product->resolveCycle($it->selected_cycle) ?? 'one_time';
                if ($cycle === 'one_time') continue;

                $exists = Subscription::where('order_id', $order->id)
                    ->where('product_id', $product->id)
                    ->exists();
                if ($exists) continue;

                $isManualPending = $product->type === 'service' && $product->manual_activation;
                $now             = Carbon::now();
                $periodEnd = $cycle === 'yearly'
                    ? $now->copy()->addYear()
                    : $now->copy()->addMonth();

                $initialStatus = ($isManualPending || ! $hasStripe) ? 'incomplete' : 'active';

                Subscription::create([
                    'user_id'              => $order->user_id,
                    'product_id'           => $product->id,
                    'order_id'             => $order->id,
                    'status'               => $initialStatus,
                    'started_at'           => $now,
                    'current_period_start' => $now,
                    'current_period_end'   => $periodEnd,
                    'license_key'          => $product->type !== 'service'
                        ? Subscription::generateLicenseKey()
                        : null,
                ]);
            }
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] OrderObserver: subscription create failed: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }

        // Plano (tier): concede o grupo do Flarum quando o pedido inclui um
        // produto que concede grupo. Reconcilia o estado completo do comprador.
        try {
            $this->plans->syncUser(\Flarum\User\User::query()->find($order->user_id));
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] OrderObserver: plan group sync failed: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }

        $alreadySent = NotificationLog::where('related_type', 'order')
            ->where('related_id', $order->id)
            ->where('type', 'welcome')
            ->where('status', 'sent')
            ->exists();

        if (! $alreadySent) {
            try {
                $this->mailer->sendWelcome($order, $provision['reset_url'] ?? null);
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] OrderObserver: welcome email failed: '.$e->getMessage(), [
                    'order_id'  => $order->id,
                    'reference' => $order->reference,
                ]);
            }
        }
    }
}
