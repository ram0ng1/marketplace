<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Wishlist;

/**
 * Adiciona um produto à lista de desejos do comprador. Idempotente
 * (firstOrCreate). Guarda o preço atual como `alert_price` — baseline do alerta
 * de queda de preço.
 */
class AddWishlistController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $body = (array) $request->getParsedBody();
        $productId = (int) ($body['product_id'] ?? 0);
        if ($productId <= 0) {
            return new JsonResponse(['error' => 'invalid_product'], 422);
        }

        $product = Product::query()->whereKey($productId)->first();
        if ($product === null) {
            return new JsonResponse(['error' => 'product_not_found'], 404);
        }

        Wishlist::query()->firstOrCreate(
            ['user_id' => (int) $actor->id, 'product_id' => $productId],
            ['alert_price' => (float) $product->price]
        );

        return new JsonResponse([
            'data'  => ['product_id' => $productId, 'in_wishlist' => true],
            'count' => Wishlist::query()->where('user_id', (int) $actor->id)->count(),
        ]);
    }
}
