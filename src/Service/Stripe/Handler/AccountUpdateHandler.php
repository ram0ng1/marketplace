<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerSettlement;
use Stripe\Event;

/**
 * Webhook Connect: a conta do vendedor mudou de status. Atualiza as flags
 * charges/payouts e, se payouts liberou, reprocessa repasses retidos.
 */
class AccountUpdateHandler implements StripeEventHandler
{
    public function __construct(
        protected SellerSettlement $settlement,
    ) {}

    public function handle(Event $event): void
    {
        $account = $event->data->object;
        $accountId = $account->id ?? null;
        if (! is_string($accountId) || $accountId === '') {
            return;
        }

        $seller = Seller::query()->where('stripe_account_id', $accountId)->first();
        if (! $seller) {
            return;
        }

        $seller->charges_enabled = (bool) ($account->charges_enabled ?? false);
        $seller->payouts_enabled = (bool) ($account->payouts_enabled ?? false);
        $seller->save();

        if ($seller->canReceivePayouts()) {
            $this->settlement->retryHeldForSeller($seller);
        }
    }
}
