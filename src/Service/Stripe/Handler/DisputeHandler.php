<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Psr\Log\LoggerInterface;
use Stripe\Event;

/**
 * Webhook de disputa/chargeback. F1+ usa separate charges & transfers, então
 * uma disputa não reverte o repasse ao vendedor automaticamente — alertamos
 * o operador para decidir o clawback (refund seller-aware) manualmente.
 */
class DisputeHandler implements StripeEventHandler
{
    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    public function handle(Event $event): void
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
}
