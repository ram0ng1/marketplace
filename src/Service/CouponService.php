<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Database\Query\Expression;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\CouponRedemption;
use Ramon\Marketplace\Order;
use Stripe\Coupon as StripeCoupon;
use Stripe\Stripe;

class CouponService
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected CurrencyFormatter $currency,
        protected LoggerInterface $logger,
    ) {}

    protected function stripeConfigured(): bool
    {
        $key = $this->settings->get('marketplace.stripe_secret_key');
        if (! $key) return false;
        Stripe::setApiKey($key);
        Stripe::setApiVersion(StripeCheckout::STRIPE_API_VERSION);
        return true;
    }

    public function resolve(string $code, ?User $user): Coupon
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            throw new \DomainException('invalid_code');
        }

        $coupon = Coupon::where('code', $code)->first();
        if (! $coupon)            throw new \DomainException('not_found');
        if (! $coupon->isValidNow()) throw new \DomainException('expired_or_exhausted');

        if ($coupon->new_users_only) {
            if (! $user) throw new \DomainException('new_users_only_guest');
            $hasPaid = Order::where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->exists();
            if ($hasPaid) throw new \DomainException('not_new_user');
        }

        return $coupon;
    }

    public function ensureStripeCoupon(Coupon $coupon): ?string
    {
        if ($coupon->stripe_coupon_id) return $coupon->stripe_coupon_id;
        if (! $this->stripeConfigured()) return null;

        $payload = [
            'name'     => $coupon->code,
            'duration' => 'once',
            'metadata' => ['marketplace_coupon_id' => (string) $coupon->id],
        ];
        if ($coupon->discount_type === 'percent') {
            $payload['percent_off'] = (float) $coupon->discount_value;
        } else {
            $payload['amount_off'] = $this->currency->toStripeAmount($coupon->discount_value);
            $payload['currency']   = strtolower($this->currency->code());
        }
        if ($coupon->max_redemptions > 0) {
            $payload['max_redemptions'] = $coupon->max_redemptions;
        }
        if ($coupon->expires_at) {
            $payload['redeem_by'] = $coupon->expires_at->getTimestamp();
        }

        $created = StripeCoupon::create($payload);
        $coupon->stripe_coupon_id = $created->id;
        $coupon->save();
        return $created->id;
    }

    /**
     * Cupom Stripe efêmero de VALOR FIXO igual ao desconto já calculado
     * server-side. Usado por cupom do vendedor: como o desconto incide só nos
     * itens daquele vendedor, não podemos aplicar um percent_off na sessão
     * inteira (afetaria os demais vendedores). Convertemos o desconto escopado
     * num amount_off fixo, que o Stripe subtrai do total da sessão uma vez.
     * Devolve null quando o Stripe não está configurado (fluxo offline/gratuito).
     */
    public function ensureFixedAmountCoupon(float $amount): ?string
    {
        if ($amount <= 0) {
            return null;
        }
        if (! $this->stripeConfigured()) {
            return null;
        }

        $created = StripeCoupon::create([
            'amount_off'      => $this->currency->toStripeAmount($amount),
            'currency'        => strtolower($this->currency->code()),
            'duration'        => 'once',
            'max_redemptions' => 1,
            'metadata'        => ['marketplace_seller_scoped' => '1'],
        ]);

        return $created->id;
    }

    public function deleteStripeCoupon(Coupon $coupon): void
    {
        if (! $coupon->stripe_coupon_id) return;
        if (! $this->stripeConfigured()) return;
        try {
            StripeCoupon::retrieve($coupon->stripe_coupon_id)->delete();
        } catch (\Throwable) {
        }
    }

    public function recordRedemption(Coupon $coupon, Order $order): void
    {
        $exists = CouponRedemption::where('coupon_id', $coupon->id)
            ->where('order_id', $order->id)
            ->exists();
        if ($exists) return;

        Coupon::query()->getConnection()->transaction(function () use ($coupon, $order) {
            $converted = $this->convertPendingReservation($coupon);

            if ($converted === 0) {
                $affected = $this->incrementRedemptionDirectly($coupon);

                if ($affected === 0 && $coupon->max_redemptions > 0) {
                    $this->logger->warning('[marketplace] coupon overshoot under race', [
                        'coupon_id'        => $coupon->id,
                        'order_id'         => $order->id,
                        'max_redemptions'  => $coupon->max_redemptions,
                        'times_redeemed'   => $coupon->times_redeemed,
                    ]);
                }
            }

            CouponRedemption::create([
                'coupon_id'       => $coupon->id,
                'order_id'        => $order->id,
                'user_id'         => $order->user_id,
                'discount_amount' => (float) ($order->discount_total
                    ?? $coupon->calculateDiscount((float) ($order->subtotal ?? 0))),
            ]);
        });
    }

    public function tryReserve(Coupon $coupon): bool
    {
        if ($coupon->max_redemptions === 0) return true;
        $affected = Coupon::where('id', $coupon->id)
            ->whereRaw('(times_redeemed + pending_reservations) < max_redemptions')
            ->update(['pending_reservations' => new Expression('pending_reservations + 1')]);
        return $affected > 0;
    }

    public function releaseReservation(Coupon $coupon): void
    {
        if ($coupon->max_redemptions === 0) return;
        Coupon::where('id', $coupon->id)
            ->where('pending_reservations', '>', 0)
            ->update(['pending_reservations' => new Expression('pending_reservations - 1')]);
    }

    /**
     * Tentativa 1 do `recordRedemption`: converter uma reserva pendente
     * (criada por `tryReserve()`) numa redenção efetiva — decremento atômico
     * de `pending_reservations` + incremento de `times_redeemed` na mesma
     * UPDATE. Devolve `0` quando não havia reserva ativa, sinalizando ao
     * caller que precisa cair pra tentativa 2.
     */
    protected function convertPendingReservation(Coupon $coupon): int
    {
        return Coupon::where('id', $coupon->id)
            ->where('pending_reservations', '>', 0)
            ->update([
                'times_redeemed'       => new Expression('times_redeemed + 1'),
                'pending_reservations' => new Expression('pending_reservations - 1'),
            ]);
    }

    /**
     * Tentativa 2 (fallback) do `recordRedemption`: incrementar
     * `times_redeemed` diretamente quando não havia reserva pendente, mas
     * apenas se ainda há slot disponível (`max_redemptions = 0` ou
     * `times_redeemed < max_redemptions`).
     */
    protected function incrementRedemptionDirectly(Coupon $coupon): int
    {
        return Coupon::where('id', $coupon->id)
            ->where(function ($q) {
                $q->where('max_redemptions', 0)
                  ->orWhereColumn('times_redeemed', '<', 'max_redemptions');
            })
            ->update(['times_redeemed' => new Expression('times_redeemed + 1')]);
    }
}
