<?php

namespace Ramon\Marketplace\Observer;

use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;

/**
 * Observa mudanças no Order pra disparar reservas de pool no momento
 * exato em que o pedido vira "paid" — não importa o caminho:
 *
 *   - StripeWebhookController (Stripe completed)
 *   - CreateCheckoutController (free order)
 *   - UpdateOrderStatusController (admin marca como pago)
 *   - Qualquer código futuro que toque payment_status
 *
 * Sem isso, dá pra criar pedidos pagos sem assets reservados (estoque
 * "fantasma" que aparece disponível mas já foi vendido).
 */
class OrderObserver
{
    public function __construct(
        protected AssetClaimer $assets,
        protected LoggerInterface $logger,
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
    }
}
