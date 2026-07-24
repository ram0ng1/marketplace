<?php

namespace Ramon\Marketplace\Service\Stripe\Handler;

use Psr\Log\LoggerInterface;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Ativa um gift card cuja sessão de compra liquidou (saldo + código + e-mail).
 * A compra de gift card sai por sessão dedicada da Stripe (sem Order), então o
 * fulfillment do checkout roteia o metadata `gift_card_id` para cá. Só age em
 * pagamento liquidado; o GiftCardService é idempotente.
 */
class GiftCardActivator
{
    public function __construct(
        protected CurrencyFormatter $currency,
        protected GiftCardService $giftCards,
        protected LoggerInterface $logger,
    ) {}

    public function activateFromSession(int $giftCardId, mixed $session): void
    {
        $paymentStatus = (string) ($session->payment_status ?? '');
        if (! in_array($paymentStatus, ['paid', 'no_payment_required'], true)) {
            return;
        }
        $card = GiftCard::query()->find($giftCardId);
        if ($card === null) {
            return;
        }

        // Defense-in-depth (paridade com o fulfillment de pedido): confere o
        // valor/moeda liquidado contra o valor de face do cartão antes de creditar
        // saldo. A sessão é construída server-side e o webhook é assinado, então
        // isto nunca deve divergir — mas se divergir, recusamos ativar em vez de
        // creditar um saldo errado.
        if ($paymentStatus === 'paid') {
            $reportedCents = (int) ($session->amount_total ?? 0);
            $expectedCents = $this->currency->toStripeAmount((float) $card->initial_amount);
            $reportedCurr  = strtolower((string) ($session->currency ?? ''));
            $cardCurr      = strtolower((string) $card->currency);
            if ($reportedCents !== $expectedCents || ($reportedCurr !== '' && $reportedCurr !== $cardCurr)) {
                $this->logger->error('[marketplace] gift card amount/currency mismatch — recuso ativar', [
                    'gift_card_id'   => $card->id,
                    'reported_cents' => $reportedCents,
                    'expected_cents' => $expectedCents,
                    'reported_curr'  => $reportedCurr,
                    'card_curr'      => $cardCurr,
                ]);
                return;
            }
        }

        $this->giftCards->activate($card);
    }
}
