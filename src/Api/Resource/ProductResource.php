<?php

namespace Ramon\Marketplace\Api\Resource;

use Carbon\Carbon;
use Flarum\Api\Context as FlarumContext;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Flarum\Http\RequestUtil;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\Product\ProductListingQueryBuilder;
use Ramon\Marketplace\Tag;
use Tobyz\JsonApiServer\Context;
use Tobyz\JsonApiServer\Schema\CustomSort;

/**
 * Catálogo público em JSON:API (`GET /api/marketplace-products[/{id}]`).
 *
 * Mesmo escopo da loja (toggles de tipo, kill-switch multivendedor,
 * visibilidade pública) via {@see ProductListingQueryBuilder}; filtros
 * `filter[q|category|type|tag|featured|book|pool]` são lidos da query string
 * e traduzidos para o builder, por isso o endpoint zera o extrator de filtros
 * do core (AbstractDatabaseResource não aceita `filters()` sem searcher).
 * Somente leitura: escrita segue pelos controllers de vendedor/admin.
 *
 * Extensões de terceiros acrescentam campos/sorts/endpoints com
 * `(new Extend\ApiResource(ProductResource::class))`.
 *
 * @extends AbstractDatabaseResource<Product>
 */
class ProductResource extends AbstractDatabaseResource
{
    private const FILTER_MAP = [
        'q'        => 'search',
        'search'   => 'search',
        'category' => 'category',
        'type'     => 'type',
        'tag'      => 'tag',
        'featured' => 'featured',
        'book'     => 'book',
        'pool'     => 'pool',
    ];

    public function __construct(
        protected ProductListingQueryBuilder $listing,
    ) {}

    public function type(): string
    {
        return 'marketplace-products';
    }

    public function model(): string
    {
        return Product::class;
    }

    /**
     * @param FlarumContext $context
     */
    public function query(Context $context): object
    {
        return $this->listing->buildWithoutSort($context->getActor(), $this->listingParams($context));
    }

    /**
     * @return array<\Flarum\Api\Endpoint\Endpoint>
     */
    public function endpoints(): array
    {
        return [
            Endpoint\Show::make(),
            Endpoint\Index::make()
                ->paginate(24, 100)
                ->defaultSort('-bumpedAt')
                ->extractFilter(fn () => []),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('name'),
            Schema\Str::make('slug'),
            Schema\Str::make('type'),
            Schema\Str::make('packageName')->nullable(),
            Schema\Number::make('price')
                ->get(fn (Product $p) => (float) $p->price),
            Schema\Number::make('shippingCost')
                ->get(fn (Product $p) => (float) $p->shipping_cost),
            Schema\Integer::make('stock')->nullable(),
            Schema\Str::make('image')->nullable(),
            Schema\Str::make('description')->nullable(),
            Schema\Number::make('rating')
                ->get(fn (Product $p) => round((float) ($p->rating_avg ?? 0), 2)),
            Schema\Integer::make('reviewsCount')
                ->get(fn (Product $p) => (int) ($p->reviews_count ?? 0)),
            Schema\Boolean::make('isOpenSource'),
            Schema\Boolean::make('featured'),
            Schema\Boolean::make('onSale')
                ->get(fn (Product $p) => $p->isOnSale()),
            Schema\Number::make('salePrice')->nullable()
                ->get(fn (Product $p) => $p->isOnSale() ? (float) $p->sale_price : null),
            Schema\Str::make('billingCycle')
                ->get(fn (Product $p) => $p->billing_cycle ?? 'one_time'),
            Schema\Number::make('priceYearly')->nullable()
                ->get(fn (Product $p) => $p->hasDualBilling() ? (float) $p->getAttribute('price_yearly') : null),
            Schema\Boolean::make('uniquePerBuyer'),
            Schema\Integer::make('poolAvailable')->nullable()
                ->get(fn (Product $p) => $p->isUniquePerBuyer() ? (int) ($p->pool_available ?? 0) : null),
            Schema\Boolean::make('isBook')
                ->get(fn (Product $p) => $p->book_id !== null),
            Schema\Integer::make('trendingScore')
                ->get(fn (Product $p) => (int) ($p->trending_score ?? 0)),
            Schema\DateTime::make('createdAt')->nullable()
                ->get(fn (Product $p) => $p->getAttribute('created_at') ? Carbon::parse($p->getAttribute('created_at')) : null),
            Schema\DateTime::make('bumpedAt')->nullable(),
            Schema\Arr::make('tags')
                ->get(fn (Product $p) => $p->relationLoaded('tags')
                    ? $p->tags->map(fn (Tag $t) => ['name' => $t->name, 'slug' => $t->slug])->values()->all()
                    : []),
            Schema\Arr::make('seller')->nullable()
                ->get(fn (Product $p) => $this->sellerSummary($p)),
            Schema\Relationship\ToOne::make('category')
                ->type('marketplace-categories')
                ->includable(),
        ];
    }

    /**
     * @return array<\Tobyz\JsonApiServer\Schema\Sort>
     */
    public function sorts(): array
    {
        return [
            SortColumn::make('price'),
            SortColumn::make('name'),
            SortColumn::make('createdAt'),
            SortColumn::make('bumpedAt'),
            CustomSort::make('trending', fn ($query) => $this->listing->applySort($query, 'trending')),
        ];
    }

    /**
     * Só quando a relação já veio eager (listagem/show); em includes a partir
     * de outro resource fica null para não abrir uma query por linha.
     *
     * @return array<string,mixed>|null
     */
    protected function sellerSummary(Product $p): ?array
    {
        if (! $p->relationLoaded('seller') || ! $p->seller || $p->seller->status !== Seller::STATUS_ACTIVE) {
            return null;
        }

        return [
            'store_name'   => $p->seller->store_name,
            'username'     => $p->seller->user?->username,
            'rating'       => round((float) $p->seller->rating_avg, 2),
            'rating_count' => (int) $p->seller->rating_count,
        ];
    }

    /**
     * @return array<string,string>
     */
    protected function listingParams(FlarumContext $context): array
    {
        $filter = RequestUtil::extractFilter($context->request);
        $params = [];
        foreach (self::FILTER_MAP as $from => $to) {
            if (isset($filter[$from]) && is_scalar($filter[$from])) {
                $params[$to] = (string) $filter[$from];
            }
        }

        return $params;
    }
}
