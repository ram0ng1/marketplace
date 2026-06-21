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
