<?php

namespace Ramon\Marketplace\Api\Resource;

use Flarum\Api\Context as FlarumContext;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\PlanAccessService;
use Tobyz\JsonApiServer\Context;

/**
 * Planos (tiers) em JSON:API (`GET /api/marketplace-plans`). Um plano é um
 * Product com `is_plan`, sempre do admin, ativo e público. O kill-switch
 * `marketplace.plans_enabled` é aplicado pelo FeatureGateMiddleware (404),
 * que cobre também esta rota. `grantsGroup` é relacionamento includable
 * (`?include=grantsGroup`) em vez de nome resolvido por linha. Somente leitura.
 *
 * @extends AbstractDatabaseResource<Product>
 */
class PlanResource extends AbstractDatabaseResource
{
    /** @var array<int,int>|null */
    private ?array $currentPlanIds = null;
    private ?int $currentPlanActor = null;

    public function __construct(
        protected PlanAccessService $plans,
    ) {}

    public function type(): string
    {
        return 'marketplace-plans';
    }

    public function model(): string
    {
        return Product::class;
    }

    public function scope(Builder $query, Context $context): void
    {
        $query
            ->where('active', true)
            ->where('visibility', Product::VISIBILITY_PUBLIC)
            ->whereNull('seller_id')
            ->where('is_plan', true);
    }

    /**
     * @return array<\Flarum\Api\Endpoint\Endpoint>
     */
    public function endpoints(): array
    {
        return [
            Endpoint\Show::make(),
            Endpoint\Index::make()
                ->defaultSort('price'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('name'),
            Schema\Str::make('slug'),
            Schema\Str::make('description')->nullable(),
            Schema\Str::make('features')->nullable(),
            Schema\Number::make('price')
                ->get(fn (Product $p) => (float) $p->price),
            Schema\Number::make('priceYearly')->nullable()
                ->get(fn (Product $p) => $p->getAttribute('price_yearly') !== null ? (float) $p->getAttribute('price_yearly') : null),
            Schema\Str::make('billingCycle')
                ->get(fn (Product $p) => $p->billing_cycle ?? 'one_time'),
            Schema\Str::make('image')->nullable(),
            Schema\Boolean::make('isCurrent')
                ->get(fn (Product $p, FlarumContext $context) => in_array((int) $p->id, $this->currentPlanIds($context), true)),
            Schema\Relationship\ToOne::make('grantsGroup')
                ->type('groups')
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
        ];
    }

    /**
     * Uma consulta por request (memoizada por ator), não uma por plano.
     *
     * @return array<int,int>
     */
    protected function currentPlanIds(FlarumContext $context): array
    {
        $actor = $context->getActor();
        $actorId = $actor->isGuest() ? 0 : (int) $actor->id;

        if ($this->currentPlanIds === null || $this->currentPlanActor !== $actorId) {
            $this->currentPlanActor = $actorId;
            $this->currentPlanIds = array_map('intval', $this->plans->currentPlanIds($actorId > 0 ? $actor : null));
        }

        return $this->currentPlanIds;
    }
}
