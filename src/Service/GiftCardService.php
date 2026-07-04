<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Database\Query\Expression;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\GiftCardRedemption;
use Ramon\Marketplace\Order;

/**
 * Regras dos gift cards: iniciar a compra (cria o cartão `pending` + a Stripe
 * Session dedicada), ativar no webhook (saldo + código + e-mail, idempotente) e
 * resgatar no checkout (decremento atômico do saldo com auditoria idempotente).
 */
class GiftCardService
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected MarketplaceMailer $mailer,
        protected SettingsRepositoryInterface $settings,
        protected CurrencyFormatter $currency,
        protected LoggerInterface $logger,
    ) {}

    public function minAmount(): float
    {
        return max(1.0, (float) $this->settings->get('marketplace.giftcard_min', '10'));
    }

    public function maxAmount(): float
    {
        return max($this->minAmount(), (float) $this->settings->get('marketplace.giftcard_max', '1000'));
    }

    /**
     * Cria o cartão `pending` e a sessão Stripe de compra. Devolve a URL de
     * pagamento e o id do cartão. Lança DomainException em valor inválido.
     *
     * @return array{card: GiftCard, url: ?string}
     */
    public function startPurchase(
        User $buyer,
        float $amount,
        ?string $recipientEmail,
        ?string $recipientName,
        ?string $message,
    ): array {
        $amount = round($amount, 2);
        if ($amount < $this->minAmount() || $amount > $this->maxAmount()) {
            throw new \DomainException('invalid_amount');
        }
        if ($recipientEmail !== null && $recipientEmail !== '' && ! filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
            throw new \DomainException('invalid_email');
        }

        $card = new GiftCard();
        $card->code = GiftCard::generateCode();
        $card->currency = $this->currency->code();
        $card->initial_amount = $amount;
        $card->balance = 0;
        $card->status = GiftCard::STATUS_PENDING;
        $card->purchaser_id = (int) $buyer->id;
        $card->recipient_email = $recipientEmail ?: null;
        $card->recipient_name = $recipientName !== null ? mb_substr(trim($recipientName), 0, 120) : null;
        $card->message = $message !== null ? mb_substr(trim($message), 0, 500) : null;
        $card->save();

        $url = null;
        if ($this->stripe->isEnabled()) {
            $session = $this->stripe->createGiftCardSession($card, $recipientEmail ?: ($buyer->email ?? null));
            $card->stripe_session_id = $session->id;
            $card->save();
            $url = $session->url;
        }

        return ['card' => $card, 'url' => $url];
    }

    /**
     * Emite um gift card diretamente (cortesia do admin), já ativo e com saldo,
     * sem passar pela Stripe. Envia o e-mail quando pedido e há destinatário.
     */
    public function issueDirect(
        float $amount,
        ?string $recipientEmail,
        ?string $recipientName,
        ?string $message,
        bool $sendEmail,
    ): GiftCard {
        $amount = round($amount, 2);
        if ($amount <= 0) {
            throw new \DomainException('invalid_amount');
        }
        if ($recipientEmail !== null && $recipientEmail !== '' && ! filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
            throw new \DomainException('invalid_email');
        }

        $card = new GiftCard();
        $card->code = GiftCard::generateCode();
        $card->currency = $this->currency->code();
        $card->initial_amount = $amount;
        $card->balance = $amount;
        $card->status = GiftCard::STATUS_ACTIVE;
        $card->activated_at = Carbon::now();
        $card->recipient_email = $recipientEmail ?: null;
        $card->recipient_name = $recipientName !== null ? mb_substr(trim($recipientName), 0, 120) : null;
        $card->message = $message !== null ? mb_substr(trim($message), 0, 500) : null;
        $card->save();

        if ($sendEmail && $card->recipient_email) {
            if ($this->mailer->sendGiftCard($card)) {
                $card->delivered_at = Carbon::now();
                $card->save();
            }
        }

        return $card;
    }

    /**
     * Ativa um cartão pago: saldo = valor, status active, e-mail ao destinatário.
     * Idempotente — cartão já ativo sai no early-return (re-entrega de webhook).
     */
    public function activate(GiftCard $card): void
    {
        $activated = GiftCard::query()->getConnection()->transaction(function () use ($card): ?GiftCard {
            /** @var ?GiftCard $fresh */
            $fresh = GiftCard::query()->whereKey($card->id)->lockForUpdate()->first();
            if ($fresh === null || $fresh->status !== GiftCard::STATUS_PENDING) {
                return null;
            }
            $fresh->balance = (float) $fresh->initial_amount;
            $fresh->status = GiftCard::STATUS_ACTIVE;
            $fresh->activated_at = Carbon::now();
            $fresh->save();

            return $fresh;
        });

        if ($activated === null) {
            return;
        }

        $buyer = $activated->purchaser_id ? User::query()->find((int) $activated->purchaser_id) : null;
        $sent = $this->mailer->sendGiftCard($activated, $buyer?->email);
        if ($sent) {
            $activated->delivered_at = Carbon::now();
            $activated->save();
        }
    }

    /**
     * Resolve um cartão resgatável pelo código. Lança DomainException tipada.
     */
    public function resolve(string $code): GiftCard
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            throw new \DomainException('invalid_code');
        }
        $card = GiftCard::query()->where('code', $code)->first();
        if ($card === null) {
            throw new \DomainException('not_found');
        }
        if (! $card->isRedeemable()) {
            throw new \DomainException('not_redeemable');
        }
        return $card;
    }

    /**
     * Quanto do cartão pode abater um total. Nunca acima do saldo nem do total.
     */
    public function applicable(GiftCard $card, float $total): float
    {
        return round(min((float) $card->balance, max(0.0, $total)), 2);
    }

    /**
     * Debita o valor aplicado do saldo, no pagamento do pedido. Atômico e
     * idempotente: a UNIQUE (gift_card_id, order_id) impede débito duplo em
     * re-entrega de webhook. Depleta o cartão quando o saldo chega a zero.
     */
    public function redeem(Order $order): void
    {
        if (! $order->gift_card_code || (float) $order->gift_applied <= 0) {
            return;
        }
        $card = GiftCard::query()->where('code', strtoupper((string) $order->gift_card_code))->first();
        if ($card === null) {
            return;
        }

        $already = GiftCardRedemption::query()
            ->where('gift_card_id', (int) $card->id)
            ->where('order_id', (int) $order->id)
            ->exists();
        if ($already) {
            return;
        }

        $amount = round((float) $order->gift_applied, 2);

        GiftCard::query()->getConnection()->transaction(function () use ($card, $order, $amount) {
            $affected = GiftCard::query()
                ->whereKey($card->id)
                ->where('balance', '>=', $amount)
                ->update(['balance' => new Expression('balance - ' . $amount)]);

            if ($affected === 0) {
                $this->logger->warning('[marketplace] gift card redeem overshoot', [
                    'gift_card_id' => $card->id,
                    'order_id'     => $order->id,
                    'amount'       => $amount,
                ]);
                return;
            }

            GiftCardRedemption::query()->create([
                'gift_card_id' => (int) $card->id,
                'order_id'     => (int) $order->id,
                'amount'       => $amount,
                'created_at'   => Carbon::now(),
            ]);

            GiftCard::query()
                ->whereKey($card->id)
                ->where('balance', '<=', 0)
                ->update(['status' => GiftCard::STATUS_DEPLETED]);
        });
    }
}
