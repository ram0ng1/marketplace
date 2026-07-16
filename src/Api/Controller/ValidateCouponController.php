<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\CouponService;

class ValidateCouponController implements RequestHandlerInterface
{
    /** Tentativas permitidas por janela. */
    protected const MAX_ATTEMPTS = 20;
    /** Janela de contagem em segundos. */
    protected const WINDOW_SECONDS = 60;

    public function __construct(
        protected CartManager $cart,
        protected CouponService $coupons,
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
        protected ClientIp $clientIp,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $body  = $request->getParsedBody() ?? [];
        $code  = (string) ($body['code'] ?? '');

        $bucket = sprintf(
            'mp.coupon.try.%s.%s',
            $actor->isGuest() ? 'g' : (string) $actor->id,
            substr(hash('sha256', $this->clientIp->forRequest($request)), 0, 16),
        );
        $tries = (int) $this->cache->get($bucket, 0);
        if ($tries >= self::MAX_ATTEMPTS) {
            $this->logger->warning('[marketplace] coupon validate rate-limited', [
                'user_id' => $actor->isGuest() ? null : $actor->id,
                'tries'   => $tries,
            ]);
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $tries + 1, self::WINDOW_SECONDS);

        try {
            $coupon = $this->coupons->resolve($code, $actor->isGuest() ? null : $actor);
        } catch (\DomainException $e) {
            $this->logger->info('[marketplace] coupon validate rejected', [
                'reason'  => $e->getMessage(),
                'user_id' => $actor->isGuest() ? null : $actor->id,
            ]);
            return new JsonResponse(['error' => 'invalid_or_inapplicable'], 422);
        }

        // Cupom do vendedor incide só nos itens daquele vendedor; cupom da
        // plataforma, no carrinho inteiro. A base do desconto segue essa regra,
        // mas o total exibido é sempre sobre o carrinho cheio.
        $sellerScope = $coupon->isSellerScoped() ? (int) $coupon->seller_id : null;
        $cartItems = $this->cart->items($request);
        $fullSubtotal = 0.0;
        $scopedSubtotal = 0.0;
        foreach ($cartItems as $it) {
            if (! $it->product) {
                continue;
            }
            $line = (float) $it->product->price * (int) $it->quantity;
            $fullSubtotal += $line;
            $sellerOk  = $sellerScope === null || (int) $it->product->seller_id === $sellerScope;
            $productOk = $coupon->appliesToProduct((int) $it->product->id);
            if ($sellerOk && $productOk) {
                $scopedSubtotal += $line;
            }
        }

        // Cupom com escopo (vendedor OU produto) que não pega nenhum item do
        // carrinho é inaplicável.
        if ($coupon->isScoped() && $scopedSubtotal <= 0) {
            return new JsonResponse(['error' => 'invalid_or_inapplicable'], 422);
        }

        $discount = $coupon->calculateDiscount($scopedSubtotal);

        return new JsonResponse(['data' => [
            'code'              => $coupon->code,
            'discount_type'     => $coupon->discount_type,
            'discount_value'    => (float) $coupon->discount_value,
            'discount_amount'   => $discount,
            'new_total'         => max(0, round($fullSubtotal - $discount, 2)),
            'new_users_only'    => $coupon->new_users_only,
            'seller_scoped'     => $sellerScope !== null,
            'product_scoped'    => $coupon->isProductScoped(),
        ]]);
    }
}
