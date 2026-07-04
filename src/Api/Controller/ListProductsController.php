<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductCardPresenter;
use Ramon\Marketplace\Service\Product\ProductListingQueryBuilder;
use Ramon\Marketplace\Service\ProductOwnership;

class ListProductsController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected ProductListingQueryBuilder $listing,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $q     = $request->getQueryParams();
        $actor = RequestUtil::getActor($request);

        $query  = $this->listing->build($actor, $q);
        $limit  = min(100, max(1, (int) ($q['limit']  ?? 24)));
        $offset = max(0, (int) ($q['offset'] ?? 0));
        $total  = (clone $query)->count();

        /** @var \Illuminate\Support\Collection<int, Product> $products */
        $products = $query->offset($offset)->limit($limit)->get();

        $ownedProductIds = [];
        if (! $actor->isGuest() && $products->isNotEmpty()) {
            $pageIds = $products->pluck('id')->all();
            $ownedProductIds = array_flip($this->ownership->ownedFromSet($actor, $pageIds));
            $physicalIds = $products->where('type', 'physical')->pluck('id')->all();
            foreach ($physicalIds as $pid) {
                unset($ownedProductIds[$pid]);
            }
        }

        $items = array_map(
            fn (Product $p) => ProductCardPresenter::present($p, isset($ownedProductIds[$p->id])),
            $products->all()
        );

        return new JsonResponse([
            'data'  => $items,
            'total' => $total,
            'limit' => $limit,
            'offset'=> $offset,
        ]);
    }
}
