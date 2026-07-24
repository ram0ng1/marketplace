<?php

namespace Ramon\Marketplace\Service\Stripe;

use Ramon\Marketplace\Service\Stripe\Handler\AccountUpdateHandler;
use Ramon\Marketplace\Service\Stripe\Handler\CheckoutFulfillmentHandler;
use Ramon\Marketplace\Service\Stripe\Handler\DisputeHandler;
use Ramon\Marketplace\Service\Stripe\Handler\SubscriptionSyncService;

/**
 * Router dos eventos de webhook da Stripe. Despachado pelo ProcessStripeEventJob
 * (assíncrono); pode também ser invocado por uma console command de
 * re-processamento sem reentrar no pipeline da fila. Cada tipo de evento é
 * roteado para o handler do seu domínio (checkout, assinatura, conta Connect,
 * disputa) — a lógica vive nas classes de Handler\, não aqui.
 */
class EventProcessor
{
    public function __construct(
        protected CheckoutFulfillmentHandler $checkout,
        protected SubscriptionSyncService $subscriptions,
        protected AccountUpdateHandler $accounts,
        protected DisputeHandler $disputes,
    ) {}

    public function process(\Stripe\Event $event): void
    {
        match ($event->type) {
            'checkout.session.completed',
            'checkout.session.async_payment_succeeded' => $this->checkout->handleCompleted($event),

            'checkout.session.expired',
            'checkout.session.async_payment_failed' => $this->checkout->handleFailed($event),

            'customer.subscription.created',
            'customer.subscription.updated' => $this->subscriptions->handleSync($event),

            'customer.subscription.deleted' => $this->subscriptions->handleDeleted($event),

            'invoice.paid',
            'invoice.payment_succeeded' => $this->subscriptions->handleInvoicePaid($event),

            'invoice.payment_failed' => $this->subscriptions->handleInvoiceFailed($event),

            'account.updated' => $this->accounts->handle($event),

            'charge.dispute.created' => $this->disputes->handle($event),

            default => null,
        };
    }
}
