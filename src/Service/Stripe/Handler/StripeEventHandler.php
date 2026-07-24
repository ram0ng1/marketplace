<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Stripe\Event;

/**
 * Contrato dos handlers de evento Stripe. O EventProcessor é um router fino que
 * despacha cada `\Stripe\Event` para o handler do seu domínio (checkout,
 * assinatura, gift card, conta Connect, disputa), mantendo cada fluxo testável
 * isoladamente em vez de concentrado numa única classe.
 */
interface StripeEventHandler
{
    public function handle(Event $event): void;
}
