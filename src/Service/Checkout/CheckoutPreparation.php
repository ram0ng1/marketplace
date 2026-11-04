<?php

namespace Ramon\Marketplace\Service\Checkout;

use Flarum\User\User;
use Illuminate\Support\Collection;
use Ramon\Marketplace\Coupon;

/**
 * Data class imutável com tudo o que o `CheckoutPreparer` extraiu/validou
 * a partir do request: billing sanitizado, totals já com desconto, coupon
 * reservado, activation fields, e o modo de finalização resolvido (free /
 * offline / stripe). O controller só precisa orquestrar: chama `build()`
 * com esses dados, depois `finalize<Mode>($prep)`.
 */
class CheckoutPreparation
{
    /**
     * @param array<string,mixed>                      $billing
     * @param Collection                               $checkoutFields
     * @param array<int,string>                        $activationValuesByField
     * @param array{subtotal:float,shipping:float,discount:float,total:float,stripe_fee:float} $totals
     */
    public function __construct(
        public readonly array $billing,
        public readonly string $notes,
        public readonly Collection $checkoutFields,
        public readonly array $activationValuesByField,
        public readonly ?Coupon $coupon,
        public readonly float $discountAmount,
        public readonly ?string $giftCardCode,
        public readonly float $giftApplied,
        public readonly array $totals,
        public readonly bool $hasSubscription,
        public readonly bool $hasPhysical,
        public readonly bool $isFreeOrder,
        public readonly ?User $actor,
        public readonly ?\DateTimeInterface $ageConfirmedAt = null,
        public readonly ?string $ageConfirmedIp = null,
    ) {}
}
