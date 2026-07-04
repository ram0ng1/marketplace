<?php

namespace Ramon\Marketplace\Api\Controller;

use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ClientIp;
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
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $body = $request->getParsedBody() ?? [];
        $code = (string) ($body['code'] ?? '');

        $bucket = 'mp.gift.try.' . substr(hash('sha256', $this->clientIp->forRequest($request)), 0, 16);
        $tries = (int) $this->cache->get($bucket, 0);
        if ($tries >= self::MAX_ATTEMPTS) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $tries + 1, self::WINDOW_SECONDS);

        try {
            $card = $this->giftCards->resolve($code);
        } catch (\DomainException) {
            return new JsonResponse(['error' => 'invalid_or_inapplicable'], 422);
        }

        $totals = $this->cart->totals($request);
        $total = (float) ($totals['total'] ?? 0);
        $applicable = $this->giftCards->applicable($card, $total);

        return new JsonResponse(['data' => [
            'code'       => $card->code,
            'balance'    => (float) $card->balance,
            'applicable' => $applicable,
            'new_total'  => max(0, round($total - $applicable, 2)),
        ]]);
    }
}
