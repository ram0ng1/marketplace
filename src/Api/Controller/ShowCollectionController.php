<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Collection;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductCardPresenter;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * Vitrine de uma coleção (por slug): a coleção + seus produtos ativos/públicos
 * na ordem do pivot, no shape de card da loja. Público.
 */
class ShowCollectionController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $slug = (string) ($request->getQueryParams()['slug'] ?? '');
        $actor = RequestUtil::getActor($request);

        $collection = Collection::query()->where('slug', $slug)->where('active', true)->first();
        if ($collection === null) {
            throw new RouteNotFoundException();
        }

        $orderedIds = $collection->products()
            ->orderBy('marketplace_collection_product.position')
            ->pluck('marketplace_products.id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $products = $orderedIds === []
            ? \Illuminate\Support\Collection::make()
            : Product::query()
                ->with(['category', 'seller.user', 'linkedBook', 'tags'])
                ->findMany($orderedIds)
                ->keyBy('id');

        $owned = ($orderedIds === [] || $actor->isGuest())
            ? []
            : array_flip($this->ownership->ownedFromSet($actor, $orderedIds));

        $items = [];
        foreach ($orderedIds as $pid) {
            $p = $products->get($pid);
            if (! $p instanceof Product || ! $p->active || (string) $p->getAttribute('visibility') !== Product::VISIBILITY_PUBLIC) {
                continue;
            }
            $items[] = ProductCardPresenter::present($p, isset($owned[$pid]) && $p->type !== 'physical');
        }

        return new JsonResponse(['data' => [
            'name'        => (string) $collection->name,
            'slug'        => (string) $collection->slug,
            'description' => $collection->description,
            'products'    => $items,
        ]]);
    }
}
