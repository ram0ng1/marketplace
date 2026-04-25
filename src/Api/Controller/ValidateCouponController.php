<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CouponService;

/**
 * Endpoint público: o cliente digita um código e recebe o desconto
 * calculado sobre o subtotal atual do seu carrinho. Não grava nada —
 * é só preview; a aplicação real acontece no CreateCheckoutController.
 */
class ValidateCouponController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected CouponService $coupons,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $body  = $request->getParsedBody() ?? [];
        $code  = (string) ($body['code'] ?? '');

        try {
            $coupon = $this->coupons->resolve($code, $actor->isGuest() ? null : $actor);
        } catch (\DomainException $e) {
            return new JsonResponse(['error' => $e->getMessage()], 422);
        }

        // Subtotal atual do carrinho do usuário (se logado) OU do session cart.
        $cartItems = $this->cart->items($request);
        $subtotal = 0.0;
        foreach ($cartItems as $it) {
            if ($it->product) {
                $subtotal += (float) $it->product->price * (int) $it->quantity;
            }
        }

        $discount = $coupon->calculateDiscount($subtotal);

        return new JsonResponse(['data' => [
            'code'              => $coupon->code,
            'discount_type'     => $coupon->discount_type,
            'discount_value'    => (float) $coupon->discount_value,
            'discount_amount'   => $discount,
            'new_total'         => max(0, round($subtotal - $discount, 2)),
            'new_users_only'    => $coupon->new_users_only,
        ]]);
    }
}
