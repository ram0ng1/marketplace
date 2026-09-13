<?php

namespace Ramon\Marketplace\Api\Resource;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\Category;
use Tobyz\JsonApiServer\Context;

/**
 * Categorias da loja em JSON:API (`GET /api/marketplace-categories[/{id}]`).
 * Esconde categorias de um tipo cujo toggle está desligado (físico; digital
 * quando digital E pool estão off), como a listagem legada. `productsCount`
 * é agregado em lote pelo core (sem N+1). Somente leitura.
 *
 * @extends AbstractDatabaseResource<Category>
 */
class CategoryResource extends AbstractDatabaseResource
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function type(): string
    {
        return 'marketplace-categories';
    }

    public function model(): string
    {
        return Category::class;
    }

    public function scope(Builder $query, Context $context): void
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled', '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled', '1');

        $hidden = [];
        if (! $physicalEnabled) {
            $hidden[] = 'physical';
        }
        if (! $digitalEnabled && ! $poolEnabled) {
            $hidden[] = 'digital';
        }
        if ($hidden !== []) {
            $query->where(fn ($q) => $q->whereNull('type')->orWhereNotIn('type', $hidden));
        }
    }

    /**
     * @return array<\Flarum\Api\Endpoint\Endpoint>
     */
    public function endpoints(): array
    {
        return [
            Endpoint\Show::make(),
            Endpoint\Index::make()
                ->defaultSort('sortOrder,name'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('name'),
            Schema\Str::make('slug'),
            Schema\Str::make('type')->nullable(),
            Schema\Integer::make('sortOrder')
                ->get(fn (Category $c) => (int) $c->sort_order),
            Schema\Integer::make('productsCount')
                ->countRelation('products'),
            Schema\Relationship\ToOne::make('parent')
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
            SortColumn::make('sortOrder'),
            SortColumn::make('name'),
        ];
    }
}
