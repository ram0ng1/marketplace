<?php

namespace Ramon\Marketplace\Service\Checkout;

use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\GiftCard;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Cotação do carrinho com cupom e/ou gift card aplicados. Fonte ÚNICA da
 * base de cálculo do desconto (mesma regra do checkout) e dos totais que o
 * cliente vê antes de pagar: a taxa de processamento é recalculada sobre o
 * líquido (subtotal - desconto - gift + frete), exatamente como
 * `CartManager::totalsWith()` faz na finalização. Sem isso o front exibia a
 * taxa sobre o subtotal cheio e o cupom "não abatia" a taxa.
 */
class CartQuoter
{
    public function __construct(
        protected CartManager $cart,
        protected GiftCardService $giftCards,
    ) {}

    /**
     * Base de cálculo do desconto. Sem escopo (cupom da plataforma sem
     * restrição de produto): subtotal inteiro do carrinho (legado). Com escopo:
     * soma só os itens ELEGÍVEIS — passam pelo escopo do vendedor (quando houver)
     * E pelo escopo de produto (include/exclude). Bundles (multi-vendedor por
     * natureza) ficam de fora do escopo do vendedor. Usa `priceForLicense`
     * (promoção + licença) — a mesma fonte do subtotal.
     */
    public function couponBase(ServerRequestInterface $request, Coupon $coupon): float
    {
        if (! $coupon->isScoped()) {
            $rawTotals = $this->cart->totals($request);
            return (float) $rawTotals['subtotal'];
        }

        $base = 0.0;
        foreach ($this->cart->items($request) as $it) {
            if (! $it->product) {
                continue;
            }
            if ($coupon->isSellerScoped() && (int) $it->product->seller_id !== (int) $coupon->seller_id) {
                continue;
            }
            if (! $coupon->appliesToProduct((int) $it->product->id)) {
                continue;
            }
            $unit = (float) $it->product->priceForLicense($it->selected_cycle, $it->license_type);
            $base = round($base + $unit * (int) $it->quantity, 2);
        }
        return $base;
    }

    public function couponDiscount(ServerRequestInterface $request, Coupon $coupon): float
    {
        return $coupon->calculateDiscount($this->couponBase($request, $coupon));
    }

    /**
     * Totais com cupom e gift aplicados. O gift abate o total DEPOIS do cupom
     * (mesma ordem do CheckoutPreparer) e a taxa de processamento incide só
     * sobre o que sobra para o cartão.
     *
     * @return array{discount: float, gift_applied: float, totals: array<string, float|int>}
     */
    public function quote(ServerRequestInterface $request, ?Coupon $coupon, ?GiftCard $card): array
    {
        $discount = $coupon ? $this->couponDiscount($request, $coupon) : 0.0;

        $gift = 0.0;
        if ($card) {
            $afterCoupon = (float) $this->cart->totalsWith($request, $discount)['total'];
            $gift = $this->giftCards->applicable($card, $afterCoupon);
        }

        $totals = $this->cart->totalsWith($request, $discount + $gift);

        return [
            'discount'     => $discount,
            'gift_applied' => $gift,
            'totals'       => $totals,
        ];
    }
}
