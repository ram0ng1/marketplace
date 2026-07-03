<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductCardPresenter;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Wishlist;

/**
 * Lista os produtos na wishlist do comprador, no shape de card da loja. O
 * frontend reusa o mesmo componente de card e extrai os ids para o store local.
 */
class ListMyWishlistController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $productIds = Wishlist::query()
            ->where('user_id', (int) $actor->id)
            ->orderBy('id', 'desc')
            ->pluck('product_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if ($productIds === []) {
            return new JsonResponse(['data' => []]);
        }

        $products = Product::query()
            ->with(['category', 'seller.user', 'linkedBook', 'tags'])
            ->findMany($productIds)
            ->keyBy('id');

        $ownedSet = array_flip($this->ownership->ownedFromSet($actor, $productIds));

        $items = [];
        foreach ($productIds as $pid) {
            $product = $products->get($pid);
            if (! $product instanceof Product) {
                continue;
            }
            $items[] = ProductCardPresenter::present(
                $product,
                isset($ownedSet[$pid]) && $product->type !== 'physical'
            );
        }

        return new JsonResponse(['data' => $items]);
    }
}
