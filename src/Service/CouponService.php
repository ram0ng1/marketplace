<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Database\ConnectionInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\CouponRedemption;
use Ramon\Marketplace\Order;
use Stripe\Coupon as StripeCoupon;
use Stripe\Stripe;

/**
 * Centraliza regras de cupom: validação no carrinho, cálculo de desconto,
 * sincronização com o Stripe (cria coupon id remoto), e registro de
 * redemption após pedido pago.
 *
 * Espelha 1:1 no Stripe para que cupons de ASSINATURA também funcionem
 * (descontos em `mode=subscription` exigem Stripe coupon id — não dá pra
 * aplicar valor diretamente como em `price_data` do modo `payment`).
 */
class CouponService
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected CurrencyFormatter $currency,
        protected ConnectionInterface $db,
        protected LoggerInterface $logger,
    ) {}

    protected function stripeConfigured(): bool
    {
        $key = $this->settings->get('marketplace.stripe_secret_key');
        if (! $key) return false;
        Stripe::setApiKey($key);
        // Fixa a mesma versão de API do StripeCheckout — ver a constante lá
        // para o porquê (bump do SDK ^20 sem mudança de comportamento).
        Stripe::setApiVersion(StripeCheckout::STRIPE_API_VERSION);
        return true;
    }

    /**
     * Resolve um código digitado pelo cliente. Checa ativo, janela, usos
     * globais e regras por-usuário (new_users_only). Retorna o Coupon
     * pronto para usar, ou lança exception com código do erro.
     */
    public function resolve(string $code, ?User $user): Coupon
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            throw new \DomainException('invalid_code');
        }

        // F-018: códigos são normalizados pra UPPER no Coupon::saving, então
        // o where usa o índice unique. Antes era `whereRaw('UPPER(code) = ?')`
        // que faz table-scan em catálogos grandes.
        $coupon = Coupon::where('code', $code)->first();
        if (! $coupon)            throw new \DomainException('not_found');
        if (! $coupon->isValidNow()) throw new \DomainException('expired_or_exhausted');

        if ($coupon->new_users_only) {
            if (! $user) throw new \DomainException('new_users_only_guest');
            // "Novo usuário" = nunca concluiu pedido pago antes.
            $hasPaid = Order::where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->exists();
            if ($hasPaid) throw new \DomainException('not_new_user');
        }

        return $coupon;
    }

    /**
     * Cria o cupom espelho no Stripe (idempotente: se já existe id, retorna).
     * Chamado ao salvar cupom no admin E on-demand antes do checkout com
     * assinatura, para garantir que o cupom está disponível remotamente.
     */
    public function ensureStripeCoupon(Coupon $coupon): ?string
    {
        if ($coupon->stripe_coupon_id) return $coupon->stripe_coupon_id;
        if (! $this->stripeConfigured()) return null;

        $payload = [
            'name'     => $coupon->code,
            'duration' => 'once',   // aplica apenas na primeira fatura; ok para one-time e subs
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
     * Remove o cupom espelho do Stripe (chamado ao deletar coupon no admin).
     * Silencioso em erro — o record local é o que importa.
     */
    public function deleteStripeCoupon(Coupon $coupon): void
    {
        if (! $coupon->stripe_coupon_id) return;
        if (! $this->stripeConfigured()) return;
        try {
            StripeCoupon::retrieve($coupon->stripe_coupon_id)->delete();
        } catch (\Throwable) {
            // noop
        }
    }

    /**
     * Grava o uso do cupom no pedido e incrementa counter. Deve ser chamado
     * quando o pedido vira "paid" (webhook ou free order).
     *
     * Race-safe: o incremento de `times_redeemed` é feito via UPDATE atômico
     * com guarda `times_redeemed < max_redemptions`, em vez do antigo
     * read-modify-write (`$coupon->increment(...)` sem WHERE) que permitia
     * dois webhooks concorrentes passarem do limite (CLAUDE.md §38.4). A
     * idempotência por order continua via `exists()` — webhook retry com o
     * mesmo `order_id` é no-op.
     */
    public function recordRedemption(Coupon $coupon, Order $order): void
    {
        // Idempotente: não grava duas vezes para o mesmo pedido.
        $exists = CouponRedemption::where('coupon_id', $coupon->id)
            ->where('order_id', $order->id)
            ->exists();
        if ($exists) return;

        $this->db->transaction(function () use ($coupon, $order) {
            // Converte uma reservation feita no checkout-time (tryReserve)
            // em redemption confirmada. Decrementa pending E incrementa
            // times_redeemed na mesma UPDATE — sem janela de inconsistência.
            // O guard de `pending > 0` impede underflow se a reservation
            // tiver expirado/sido limpa pelo cron.
            $converted = $this->db->table('marketplace_coupons')
                ->where('id', $coupon->id)
                ->where('pending_reservations', '>', 0)
                ->update([
                    'times_redeemed'       => $this->db->raw('times_redeemed + 1'),
                    'pending_reservations' => $this->db->raw('pending_reservations - 1'),
                ]);

            if ($converted === 0) {
                // Sem reservation ativa (orig fluxo direto / cleanup rodou):
                // ainda assim grava o redemption mas com guard contra
                // overshoot — igual ao fluxo legacy.
                $affected = $this->db->table('marketplace_coupons')
                    ->where('id', $coupon->id)
                    ->where(function ($q) {
                        $q->where('max_redemptions', 0)
                          ->orWhereColumn('times_redeemed', '<', 'max_redemptions');
                    })
                    ->update(['times_redeemed' => $this->db->raw('times_redeemed + 1')]);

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
                // Defensive: order pode vir in-memory sem discount_total set
                // (column tem default 0 no DB, mas o objeto carrega null) — daí
                // caímos no cálculo direto via coupon + subtotal como fallback.
                'discount_amount' => (float) ($order->discount_total
                    ?? $coupon->calculateDiscount((float) ($order->subtotal ?? 0))),
            ]);
        });
    }

    /**
     * Reserva atomicamente um slot do cupom no checkout-time (CLAUDE.md §38.4).
     * Garante que `times_redeemed + pending_reservations < max_redemptions`
     * ANTES do cliente ser redirecionado pro Stripe Checkout — sem isso,
     * N checkouts paralelos passariam pela validação `isValidNow()` e
     * todos consumiriam o desconto, com `recordRedemption` no webhook
     * só logando warning após o fato.
     *
     * Retorna `true` se reservou (caller deve chamar `releaseReservation`
     * se Stripe falhar/expirar). `false` se cap foi atingido.
     *
     * Cupons com `max_redemptions = 0` (ilimitado) sempre retornam `true`
     * sem incrementar — não há cap pra disputar.
     */
    public function tryReserve(Coupon $coupon): bool
    {
        if ($coupon->max_redemptions === 0) return true;
        $affected = $this->db->table('marketplace_coupons')
            ->where('id', $coupon->id)
            ->whereRaw('(times_redeemed + pending_reservations) < max_redemptions')
            ->update(['pending_reservations' => $this->db->raw('pending_reservations + 1')]);
        return $affected > 0;
    }

    /**
     * Libera uma reservation feita por `tryReserve()`. Chamado quando o
     * checkout Stripe é cancelado/expirado (handleSessionFailed do webhook).
     * Decremento com guard contra underflow.
     */
    public function releaseReservation(Coupon $coupon): void
    {
        if ($coupon->max_redemptions === 0) return;
        $this->db->table('marketplace_coupons')
            ->where('id', $coupon->id)
            ->where('pending_reservations', '>', 0)
            ->update(['pending_reservations' => $this->db->raw('pending_reservations - 1')]);
    }
}
