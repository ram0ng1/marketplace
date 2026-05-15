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

/**
 * Endpoint público: o cliente digita um código e recebe o desconto
 * calculado sobre o subtotal atual do seu carrinho. Não grava nada —
 * é só preview; a aplicação real acontece no CreateCheckoutController.
 *
 * Rate-limit: 20 tentativas/min por IP+ator. Sem isso, atacante
 * pode iterar candidatos ("PROMO001", "BLACK24"…) descobrindo códigos
 * válidos, especialmente se forem padrões previsíveis.
 */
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
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $body  = $request->getParsedBody() ?? [];
        $code  = (string) ($body['code'] ?? '');

        // Rate-limit por IP+ator. Atacante autenticado e anônimo são
        // bucketizados separadamente; ator anônimo cai sob o IP resolvido
        // via ClientIp (que respeita trustedProxies — se REMOTE_ADDR cru
        // fosse usado atrás de proxy, todo guest cairia no bucket do proxy).
        $bucket = sprintf(
            'mp.coupon.try.%s.%s',
            $actor->isGuest() ? 'g' : (string) $actor->id,
            substr(hash('sha256', ClientIp::resolve($request)), 0, 16),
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
            // Erro único pra cliente — não diferencia `not_found` /
            // `expired_or_exhausted` / `not_new_user`, que dava ao atacante
            // um oracle distinguindo "código não existe" de "código existe
            // mas esgotado" (F-011). A razão real fica no log do servidor
            // pra debug legítimo.
            $this->logger->info('[marketplace] coupon validate rejected', [
                'reason'  => $e->getMessage(),
                'user_id' => $actor->isGuest() ? null : $actor->id,
            ]);
            return new JsonResponse(['error' => 'invalid_or_inapplicable'], 422);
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
