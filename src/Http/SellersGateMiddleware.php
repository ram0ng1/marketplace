<?php

namespace Ramon\Marketplace\Http;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Settings\SettingsRepositoryInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * Kill-switch do multivendedor na camada de API. Quando
 * `marketplace.sellers_enabled` está desligado, toda rota relacionada a
 * vendedor (loja, produtos do vendedor, conector GitHub/Stripe do vendedor,
 * vitrine/avaliações e a gestão admin de vendedores/repasses) responde com o
 * 404 nativo do Flarum, como se a rota não existisse. Lê a setting a cada
 * request, então o toggle do admin vale sem cache:clear.
 */
class SellersGateMiddleware implements MiddlewareInterface
{
    private const SELLER_PATTERNS = [
        '#/marketplace/my/store(/|$)#',
        '#/marketplace/my/products(/|$)#',
        '#/marketplace/seller-github/#',
        '#/marketplace/connect/#',
        '#/marketplace/sellers/#',
        '#/marketplace/seller-reviews/#',
        '#/marketplace/admin/sellers(/|$)#',
        '#/marketplace/admin/seller-reviews(/|$)#',
        '#/marketplace/admin/payouts(/|$)#',
    ];

    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        if ((bool) $this->settings->get('marketplace.sellers_enabled', '0')) {
            return $handler->handle($request);
        }

        $path = $request->getUri()->getPath();
        foreach (self::SELLER_PATTERNS as $pattern) {
            if (preg_match($pattern, $path)) {
                throw new RouteNotFoundException();
            }
        }

        return $handler->handle($request);
    }
}
