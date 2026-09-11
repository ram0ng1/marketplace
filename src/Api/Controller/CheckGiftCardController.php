<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\Checkout\CartQuoter;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\GiftCardService;

/**
 * Valida um código de gift card e devolve saldo + quanto abateria o total do
 * carrinho atual. Rate-limited por IP como o de cupom.
 */
class CheckGiftCardController implements RequestHandlerInterface
{
    protected const MAX_ATTEMPTS = 20;
    protected const WINDOW_SECONDS = 60;

    public function __construct(
        protected CartManager $cart,
        protected GiftCardService $giftCards,
        protected CacheRepository $cache,
        protected ClientIp $clientIp,
        protected CartQuoter $quoter,
        protected CouponService $coupons,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body = $request->getParsedBody() ?? [];
        $code = (string) ($body['code'] ?? '');

        // Rate limit por conta + IP (não só IP): sem o componente da conta, um
        // usuário logado atrás de um NAT compartilhado ficava limitado junto com
        // vizinhos, e o limitador só-IP era o elo fraco contra automação.
        $actor = RequestUtil::getActor($request);
        $bucket = sprintf(
            'mp.gift.try.%s.%s',
            $actor->isGuest() ? 'g' : (string) $actor->id,
            substr(hash('sha256', $this->clientIp->forRequest($request)), 0, 16),
        );
        $this->cache->add($bucket, 0, self::WINDOW_SECONDS);
        if ((int) $this->cache->increment($bucket) > self::MAX_ATTEMPTS) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }

        try {
            $card = $this->giftCards->resolve($code);
        } catch (\DomainException) {
            return new JsonResponse(['error' => 'invalid_or_inapplicable'], 422);
        }

        // Cupom já aplicado no checkout: o gift abate o total DEPOIS do cupom
        // e a taxa de processamento incide só sobre o que sobra para o cartão.
        // Cupom inválido aqui é ignorado (tem endpoint/erro próprios).
        $coupon = null;
        $couponCode = strtoupper(trim((string) ($body['coupon_code'] ?? '')));
        if ($couponCode !== '') {
            try {
                $coupon = $this->coupons->resolve($couponCode, $actor->isGuest() ? null : $actor);
                if ($coupon->isScoped() && $this->quoter->couponBase($request, $coupon) <= 0) {
                    $coupon = null;
                }
            } catch (\DomainException) {
                $coupon = null;
            }
        }

        $quote = $this->quoter->quote($request, $coupon, $card);

        return new JsonResponse(['data' => [
            'code'            => $card->code,
            'balance'         => (float) $card->balance,
            'applicable'      => $quote['gift_applied'],
            'discount_amount' => $quote['discount'],
            'totals'          => $quote['totals'],
            'new_total'       => (float) $quote['totals']['total'],
        ]]);
    }
}
