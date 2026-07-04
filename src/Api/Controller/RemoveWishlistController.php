<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Wishlist;

/**
 * Remove um produto da lista de desejos do comprador. O id da rota é o
 * product_id; a remoção é escopada ao próprio ator.
 */
class RemoveWishlistController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $productId = (int) ($request->getQueryParams()['id'] ?? 0);
        if ($productId > 0) {
            Wishlist::query()
                ->where('user_id', (int) $actor->id)
                ->where('product_id', $productId)
                ->delete();
        }

        return new JsonResponse([
            'data'  => ['product_id' => $productId, 'in_wishlist' => false],
            'count' => Wishlist::query()->where('user_id', (int) $actor->id)->count(),
        ]);
    }
}
