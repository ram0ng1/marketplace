<?php

namespace Ramon\Marketplace\Api\Resource;

use Flarum\Api\Context as FlarumContext;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\OrderItem;
use Tobyz\JsonApiServer\Context;

/**
 * Itens de pedido em JSON:API, alcançáveis só por `?include=items` a partir de
 * {@see OrderResource} (sem endpoints próprios). O escopo repete a posse do
 * pedido pelo ator, porque o core aplica `scope()` do resource relacionado ao
 * carregar includes. `productName` é o snapshot gravado na compra (não abre
 * query por item); o produto atual vem por `include=items.product`.
 *
 * @extends AbstractDatabaseResource<OrderItem>
 */
class OrderItemResource extends AbstractDatabaseResource
{
    public function type(): string
    {
        return 'marketplace-order-items';
    }

    public function model(): string
    {
        return OrderItem::class;
    }

    /**
     * @param FlarumContext $context
     */
    public function scope(Builder $query, Context $context): void
    {
        $actor = $context->getActor();
        $userId = $actor->isGuest() ? 0 : (int) $actor->id;
        $query->whereHas('order', fn ($o) => $o->where('user_id', $userId));
    }

    /**
     * @return array<\Flarum\Api\Endpoint\Endpoint>
     */
    public function endpoints(): array
    {
        return [];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('productName')->nullable(),
            Schema\Str::make('productType')->nullable(),
            Schema\Integer::make('quantity')
                ->get(fn (OrderItem $it) => (int) $it->quantity),
            Schema\Number::make('price')
                ->get(fn (OrderItem $it) => (float) $it->price),
            Schema\Str::make('selectedCycle')->nullable(),
            Schema\Str::make('licenseType')->nullable(),
            Schema\Integer::make('downloadCount')
                ->get(fn (OrderItem $it) => (int) $it->download_count),
            Schema\Integer::make('downloadLimit')->nullable()
                ->get(fn (OrderItem $it) => $it->download_limit !== null ? (int) $it->download_limit : null),
            Schema\Relationship\ToOne::make('product')
                ->type('marketplace-products')
                ->includable(),
        ];
    }
}
