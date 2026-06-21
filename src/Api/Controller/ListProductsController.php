<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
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

        $items = array_map(fn (Product $p) => [
            'id'            => $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'type'          => $p->type,
            'package_name'  => $p->package_name,
            'price'         => (float) $p->price,
            'shipping_cost' => (float) $p->shipping_cost,
            'stock'         => $p->stock,
            'image'         => $p->image,
            'description'   => $p->description,
            'category'      => $p->category ? [
                'id'   => $p->category->id,
                'name' => $p->category->name,
                'slug' => $p->category->slug,
                'type' => $p->category->type,
            ] : null,
            'rating'         => round((float) ($p->rating_avg ?? 0), 2),
            'reviews_count'  => (int) ($p->reviews_count ?? 0),
            'is_open_source' => (bool) $p->is_open_source,
            'billing_cycle'  => $p->billing_cycle ?? 'one_time',
            'price_yearly'   => $p->hasDualBilling() ? (float) $p->price_yearly : null,
            'already_owned'  => isset($ownedProductIds[$p->id]),
            'unique_per_buyer' => (bool) $p->unique_per_buyer,
            'pool_available'   => $p->isUniquePerBuyer() ? (int) ($p->pool_available ?? 0) : null,
            'is_book'        => $p->book_id !== null,
            'book'           => $p->linkedBook ? [
                'authors' => $p->linkedBook->authors,
                'format'  => $p->linkedBook->format,
            ] : null,
            'seller'         => $p->seller ? [
                'store_name'   => $p->seller->store_name,
                'username'     => $p->seller->user?->username,
                'rating'       => round((float) $p->seller->rating_avg, 2),
                'rating_count' => (int) $p->seller->rating_count,
            ] : null,
        ], $products->all());

        return new JsonResponse([
            'data'  => $items,
            'total' => $total,
            'limit' => $limit,
            'offset'=> $offset,
        ]);
    }
}
