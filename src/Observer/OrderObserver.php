<?php

namespace Ramon\Marketplace\Observer;

use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Subscription;

/**
 * Observa mudanças no Order pra disparar reservas de pool no momento
 * exato em que o pedido vira "paid" — não importa o caminho:
 *
 *   - StripeWebhookController (Stripe completed)
 *   - CreateCheckoutController (free order)
 *   - UpdateOrderStatusController (admin marca como pago)
 *   - Qualquer código futuro que toque payment_status
 *
 * Também faz provisioning de usuário Flarum e envio do welcome email,
 * centralizado aqui para cobrir todos os caminhos. O notifyWelcome do
 * StripeWebhookController tem idempotência via NotificationLog, portanto
 * não duplica o envio quando o webhook também tenta disparar.
 */
class OrderObserver
{
    public function __construct(
        protected AssetClaimer $assets,
        protected LoggerInterface $logger,
        protected UserProvisioner $provisioner,
        protected MarketplaceMailer $mailer,
    ) {}

    /**
     * Dispara após o save quando payment_status mudou pra 'paid'.
     * `saved` em vez de `saving` porque precisamos do ID do order já
     * persistido (claim escreve em digital_assets vinculando ao item).
     */
    public function saved(Order $order): void
    {
        // wasChanged retorna true só pra mudanças neste save (não cumulativo).
        if (! $order->wasChanged('payment_status')) return;
        if ($order->payment_status !== 'paid') return;

        // 1. Claim de assets do pool.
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

        // 2. Provisiona usuário Flarum (idempotente — retorna null se
        //    user_id já está preenchido ou feature desabilitada).
        $provision = null;
        try {
            $provision = $this->provisioner->provisionFromOrder($order);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] OrderObserver: provisioning failed: '.$e->getMessage(), [
                'order_id'  => $order->id,
                'reference' => $order->reference,
            ]);
        }

        // 3. Cria OrderActivation pending para qualquer item de serviço com
        //    manual_activation. Sem isso:
        //    - Cliente abre /my/orders/X e não vê aviso de "ativação manual
        //      em andamento" se nenhum field é prompt_at_checkout.
        //    - Admin não vê o pedido na aba "Ativações manuais" até alguém
        //      abrir o painel pela primeira vez (firstOrNew em SaveOrder...).
        //    Idempotente: firstOrCreate cria só se ainda não existe (caso já
        //    tenha sido criada pelo CreateCheckoutController quando havia
        //    fields prompt_at_checkout).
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

        // 4. Subscription local para qualquer item recorrente (assinatura).
        //    Sem isso, pedidos pagos por caminhos NÃO-Stripe (admin marca
        //    como paid, free order, offline) ou cujo webhook não criou a
        //    Subscription ficam invisíveis em /my/subscriptions — o cliente
        //    "perde" o serviço da vista. Idempotente: pula se já existe
        //    Subscription pra esse order_id+product_id (caso webhook do
        //    Stripe tenha criado primeiro).
        //
        //    Anti-drift (F-014): para um produto recorrente, a fonte da
        //    verdade é o Stripe (§38.8 do CLAUDE.md). Se o pedido NÃO tem
        //    `stripe_session_id`, ele foi pago por fora (admin manual,
        //    grátis, offline) e não há ciclo Stripe pra acompanhar reembolso/
        //    cancelamento. Nesses casos a Subscription nasce com status
        //    `incomplete` (não conta em ACTIVE_STATUSES → não libera licença)
        //    e exige que o admin chame CreateManualSubscriptionController
        //    explicitamente pra ativar. Caminho Stripe permanece intacto:
        //    quando o webhook cria a Subscription, ela já vem com o status
        //    correto vindo do Stripe.
        try {
            $order->loadMissing('items.product');
            $hasStripe = ! empty($order->stripe_session_id);
            foreach ($order->items as $it) {
                $product = $it->product;
                if (! $product) continue;
                $cycle = $product->billing_cycle ?? 'one_time';
                if ($cycle === 'one_time') continue;

                $exists = Subscription::where('order_id', $order->id)
                    ->where('product_id', $product->id)
                    ->exists();
                if ($exists) continue;

                $isManualPending = $product->type === 'service' && $product->manual_activation;
                $now             = Carbon::now();
                // Calcula o fim do ciclo baseado no produto. Sem isso, o
                // /my/subscriptions não consegue exibir "Renova em DATA"
                // (campo só é preenchido pelo Stripe webhook normalmente).
                $periodEnd = $cycle === 'yearly'
                    ? $now->copy()->addYear()
                    : $now->copy()->addMonth();

                // Status inicial:
                //  - manual_activation pendente → 'incomplete' (admin ativa depois)
                //  - sem Stripe session → 'incomplete' (admin precisa ativar
                //    explicitamente via CreateManualSubscriptionController)
                //  - com Stripe session → 'active' (caminho normal)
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

        // 5. Welcome email — idempotente via NotificationLog para não
        //    duplicar quando o webhook também chama notifyWelcome.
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
