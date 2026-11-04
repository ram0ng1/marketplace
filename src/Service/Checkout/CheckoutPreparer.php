<?php

namespace Ramon\Marketplace\Service\Checkout;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Support\Collection;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Centraliza todo o trabalho de validação/normalização do pedido antes
 * dele ir pro `CheckoutOrderBuilder`. Roda em sequência:
 *
 *   1. sanitiza billing + valida required
 *   2. extrai notes (truncate + colapsa newlines)
 *   3. lê activation_values + valida campos required dos serviços com
 *      manual_activation
 *   4. resolve + reserva coupon (libera reserva se algo abaixo falhar)
 *   5. recalcula totals com desconto
 *   6. detecta mixed_cart, free_order, coupon-zero-one-time, login_required
 *
 * Toda falha vira `CheckoutValidationException` com payload + status. O
 * controller só captura e devolve JSON — handle() fica curto e focado.
 */
class CheckoutPreparer
{
    public function __construct(
        protected CartManager $cart,
        protected CouponService $coupons,
        protected GiftCardService $giftCards,
        protected SettingsRepositoryInterface $settings,
        protected LoggerInterface $logger,
        ?CartQuoter $quoter = null,
    ) {
        // Opcional só para os testes unitários que constroem o preparer à mão;
        // no container o CartQuoter é resolvido normalmente.
        $this->quoter = $quoter ?? new CartQuoter($cart, $giftCards);
    }

    protected CartQuoter $quoter;

    public function prepare(ServerRequestInterface $request, Collection $items): CheckoutPreparation
    {
        $actor   = $this->actorOf($request);
        $body    = (array) $request->getParsedBody();
        $billing = BillingValidator::sanitize((array) ($body['billing'] ?? []));

        if ($missing = BillingValidator::missingField($billing, $items)) {
            throw CheckoutValidationException::badRequest('missing_field', ['field' => $missing]);
        }

        if (! $this->isAgeConfirmed($body)) {
            throw CheckoutValidationException::badRequest('age_confirmation_required');
        }
        $ageConfirmedAt = Carbon::now();
        $ageConfirmedIp = $this->clientIp($request);

        $notes = $this->extractNotes($body);

        $activationValuesByField = $this->parseActivationValues($body);
        $checkoutFields = $this->loadCheckoutFields($items);
        $this->validateActivationFields($checkoutFields, $activationValuesByField);

        [$coupon, $discountAmount] = $this->resolveCoupon($request, $body, $actor);

        try {
            $hasSubscription = $items->contains(fn ($i) => $i->product?->isSubscription());
            $hasOneTime      = $items->contains(fn ($i) => $i->product && ! $i->product->isSubscription() && ! $i->product->isFree());
            if ($hasSubscription && $hasOneTime) {
                throw CheckoutValidationException::badRequest('mixed_cart');
            }

            // Gift card incide sobre o total já com o desconto do cupom. Não é
            // reservado: o saldo só debita no pagamento (redeem), então um
            // checkout abandonado não consome o cartão.
            $totalAfterCoupon = (float) $this->cart->totalsWith($request, $discountAmount)['total'];
            [$giftCode, $giftApplied] = $hasSubscription
                ? [null, 0.0]
                : $this->resolveGiftCard($body, $totalAfterCoupon);

            $reduction = $discountAmount + $giftApplied;
            $totals = $this->cart->totalsWith($request, $reduction);

            $allFree        = $items->every(fn ($i) => $i->product && $i->product->isFree());
            $zeroedOneTime  = $reduction > 0
                                && ((float) $totals['total']) <= 0
                                && ! $hasSubscription;
            $isFreeOrder = ($allFree && ((float) $totals['total']) <= 0) || $zeroedOneTime;

            if ($zeroedOneTime && (! $actor || $actor->isGuest())) {
                throw CheckoutValidationException::badRequest('login_required_for_coupon');
            }

            if ($hasSubscription) {
                $this->guardSubscription($items, $actor);
            }

            $hasPhysical = $items->contains(fn ($i) => $i->product && $i->product->isPhysical());

            return new CheckoutPreparation(
                billing: $billing,
                notes: $notes,
                checkoutFields: $checkoutFields,
                activationValuesByField: $activationValuesByField,
                coupon: $coupon,
                discountAmount: $discountAmount,
                giftCardCode: $giftCode,
                giftApplied: $giftApplied,
                totals: $totals,
                hasSubscription: $hasSubscription,
                hasPhysical: $hasPhysical,
                isFreeOrder: $isFreeOrder,
                actor: $actor,
                ageConfirmedAt: $ageConfirmedAt,
                ageConfirmedIp: $ageConfirmedIp,
            );
        } catch (\Throwable $e) {
            if ($coupon) {
                $this->coupons->releaseReservation($coupon);
            }
            throw $e;
        }
    }

    /**
     * Sair com 422 se algum campo `required` da activation field do produto
     * não veio preenchido. Activation fields são per-produto, definidos pelo
     * admin (ex.: domínio de licença, e-mail Bitrix).
     *
     * @param array<int,string> $activationValuesByField
     */
    protected function validateActivationFields(Collection $checkoutFields, array $activationValuesByField): void
    {
        foreach ($checkoutFields as $f) {
            $val = trim((string) ($activationValuesByField[$f->id] ?? ''));
            if ($f->required && $val === '') {
                throw CheckoutValidationException::badRequest('missing_activation_field', ['field' => $f->label]);
            }
        }
    }

    /**
     * Resolve o gift card do checkout e quanto ele abate do total (já com o
     * desconto do cupom). Devolve [null, 0.0] quando não há código ou nada a
     * abater. Cartão inválido vira 422 tipado.
     *
     * @param array<string,mixed> $body
     * @return array{0: ?string, 1: float}
     */
    protected function resolveGiftCard(array $body, float $totalAfterCoupon): array
    {
        $code = strtoupper(trim((string) ($body['gift_card_code'] ?? '')));
        if ($code === '') {
            return [null, 0.0];
        }

        try {
            $card = $this->giftCards->resolve($code);
        } catch (\DomainException $e) {
            throw CheckoutValidationException::badRequest('giftcard_' . $e->getMessage());
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] gift card resolve failed: ' . $e->getMessage(), ['code' => $code]);
            throw CheckoutValidationException::serverError('giftcard_resolve_failed');
        }

        $applied = $this->giftCards->applicable($card, $totalAfterCoupon);
        if ($applied <= 0) {
            return [null, 0.0];
        }

        return [$card->code, $applied];
    }

    /**
     * @return array{0: ?\Ramon\Marketplace\Coupon, 1: float}
     */
    protected function resolveCoupon(ServerRequestInterface $request, array $body, $actor): array
    {
        $couponCode = strtoupper(trim((string) ($body['coupon_code'] ?? '')));
        if ($couponCode === '') {
            return [null, 0.0];
        }

        try {
            $coupon = $this->coupons->resolve($couponCode, ($actor && ! $actor->isGuest()) ? $actor : null);
        } catch (\DomainException $e) {
            throw CheckoutValidationException::badRequest('coupon_' . $e->getMessage());
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] coupon resolve failed: ' . $e->getMessage(), [
                'code' => $couponCode,
            ]);
            throw CheckoutValidationException::serverError('coupon_resolve_failed');
        }

        if (! $this->coupons->tryReserve($coupon)) {
            throw CheckoutValidationException::badRequest('coupon_expired_or_exhausted');
        }

        $base = $this->couponBase($request, $coupon);

        if ($coupon->isScoped() && $base <= 0) {
            $this->coupons->releaseReservation($coupon);
            throw CheckoutValidationException::badRequest('coupon_not_applicable');
        }

        $discount = $coupon->calculateDiscount($base);
        return [$coupon, $discount];
    }

    /**
     * Base de cálculo do desconto — regra única em {@see CartQuoter::couponBase()},
     * compartilhada com a cotação que o cliente vê no checkout.
     */
    protected function couponBase(ServerRequestInterface $request, Coupon $coupon): float
    {
        return $this->quoter->couponBase($request, $coupon);
    }

    protected function guardSubscription(Collection $items, $actor): void
    {
        $autoCreate = (bool) $this->settings->get('marketplace.auto_create_user', '0');
        if ((! $actor || $actor->isGuest()) && ! $autoCreate) {
            throw CheckoutValidationException::badRequest('login_required_for_subscription');
        }
        foreach ($items as $it) {
            if (! $it->product || ! $it->product->isSubscription()) continue;
            $priceId = $it->product->stripePriceIdFor($it->selected_cycle);
            if (! $priceId) {
                throw CheckoutValidationException::badRequest('missing_stripe_price', [
                    'product' => $it->product->name,
                    'cycle'   => $it->selected_cycle ?? $it->product->billing_cycle,
                ]);
            }
        }
    }

    /**
     * Declaração de 18+ obrigatória. Só `true` booleano ou "1"/"true" vale.
     *
     * @param array<string,mixed> $body
     */
    protected function isAgeConfirmed(array $body): bool
    {
        return filter_var($body['age_confirmed'] ?? false, FILTER_VALIDATE_BOOLEAN);
    }

    protected function clientIp(ServerRequestInterface $request): ?string
    {
        $ip = $request->getAttribute('ipAddress') ?? ($request->getServerParams()['REMOTE_ADDR'] ?? null);

        return is_string($ip) && $ip !== '' ? mb_substr($ip, 0, 45) : null;
    }

    protected function extractNotes(array $body): string
    {
        $raw = mb_substr((string) ($body['notes'] ?? ''), 0, 2000);
        return preg_replace("/[\r\n]{3,}/u", "\n\n", $raw) ?? $raw;
    }

    /**
     * @return array<int,string> field_id => value
     */
    protected function parseActivationValues(array $body): array
    {
        $raw = array_slice((array) ($body['activation_values'] ?? []), 0, 50);
        $out = [];
        foreach ($raw as $av) {
            $fid = (int) ($av['field_id'] ?? 0);
            if ($fid > 0) {
                $out[$fid] = mb_substr((string) ($av['value'] ?? ''), 0, 5000);
            }
        }
        return $out;
    }

    protected function loadCheckoutFields(Collection $items): Collection
    {
        $serviceProductIds = $items
            ->filter(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation)
            ->pluck('product.id')
            ->unique()
            ->values();

        return $serviceProductIds->isNotEmpty()
            ? ActivationField::whereIn('product_id', $serviceProductIds)
                ->where('prompt_at_checkout', true)
                ->get()
            : collect();
    }

    protected function actorOf(ServerRequestInterface $request)
    {
        try {
            return RequestUtil::getActor($request);
        } catch (\Throwable) {
            return null;
        }
    }
}
