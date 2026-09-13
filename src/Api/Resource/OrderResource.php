<?php

namespace Ramon\Marketplace\Api\Resource;

use Flarum\Api\Context as FlarumContext;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\Order;
use Tobyz\JsonApiServer\Context;

/**
 * Pedidos do próprio comprador em JSON:API
 * (`GET /api/marketplace-orders[/{id}]`, `?include=items,items.product`).
 * Escopo duro por `user_id` do ator (BOLA): outro usuário recebe 404, nunca o
 * pedido alheio; convidado recebe 401. Somente leitura — checkout, reembolso e
 * demais mutações seguem pelos controllers dedicados.
 *
 * @extends AbstractDatabaseResource<Order>
 */
class OrderResource extends AbstractDatabaseResource
{
    public function type(): string
    {
        return 'marketplace-orders';
    }

    public function model(): string
    {
        return Order::class;
    }

    /**
     * @param FlarumContext $context
     */
    public function scope(Builder $query, Context $context): void
    {
        $actor = $context->getActor();
        $query->where('user_id', $actor->isGuest() ? 0 : (int) $actor->id);
    }

    /**
     * @return array<\Flarum\Api\Endpoint\Endpoint>
     */
    public function endpoints(): array
    {
        return [
            Endpoint\Show::make()
                ->authenticated(),
            Endpoint\Index::make()
                ->authenticated()
                ->paginate(20, 100)
                ->defaultSort('-createdAt'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('reference'),
            Schema\Str::make('status')->nullable(),
            Schema\Str::make('paymentStatus')->nullable(),
            Schema\Str::make('paymentMethod')->nullable(),
            Schema\Str::make('currency')->nullable(),
            Schema\Number::make('subtotal')
                ->get(fn (Order $o) => (float) $o->subtotal),
            Schema\Number::make('shippingCost')
                ->get(fn (Order $o) => (float) $o->shipping_cost),
            Schema\Number::make('discountTotal')
                ->get(fn (Order $o) => (float) $o->discount_total),
            Schema\Number::make('total')
                ->get(fn (Order $o) => (float) $o->total),
            Schema\DateTime::make('createdAt')->nullable(),
            Schema\DateTime::make('updatedAt')->nullable(),
            Schema\DateTime::make('paidAt')->nullable(),
            Schema\Integer::make('itemsCount')
                ->countRelation('items'),
            Schema\Relationship\ToMany::make('items')
                ->type('marketplace-order-items')
                ->includable(),
            Schema\Relationship\ToOne::make('user')
                ->type('users'),
        ];
    }

    /**
     * @return array<\Tobyz\JsonApiServer\Schema\Sort>
     */
    public function sorts(): array
    {
        return [
            SortColumn::make('createdAt'),
            SortColumn::make('total'),
        ];
    }
}
