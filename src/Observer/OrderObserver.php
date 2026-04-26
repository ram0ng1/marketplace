<?php

namespace Ramon\Marketplace\Observer;

use Psr\Log\LoggerInterface;
use Ramon\Marketplace\NotificationLog;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\UserProvisioner;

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

        // 3. Welcome email — idempotente via NotificationLog para não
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
