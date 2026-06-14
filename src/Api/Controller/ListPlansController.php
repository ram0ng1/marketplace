<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Group\Group;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\PlanAccessService;

/**
 * Lista pública dos planos (tiers): produtos ativos e públicos que concedem um
 * grupo do Flarum e/ou disparam ações. Ordenados por preço (níveis crescentes).
 * Marca `is_current` para o ator logado mostrar o plano vigente.
 */
class ListPlansController implements RequestHandlerInterface
{
    public function __construct(
        protected PlanAccessService $plans,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        // Planos são vendidos como assinaturas (cobrança recorrente); desligar
        // qualquer um dos dois recursos esconde a página /plans.
        if (! (bool) $this->settings->get('marketplace.plans_enabled', '1')
            || ! (bool) $this->settings->get('marketplace.subscriptions_enabled', '1')) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);

        /** @var \Illuminate\Support\Collection<int, Product> $products */
        $products = Product::query()
            ->where('active', true)
            ->where('visibility', Product::VISIBILITY_PUBLIC)
            ->whereNull('seller_id')
            ->where('is_plan', true)
            ->orderBy('price')
            ->get();

        $groupNames = Group::query()
            ->whereIn('id', $products->pluck('grants_group_id')->filter()->unique()->all())
            ->pluck('name_singular', 'id');

        $current = $this->plans->currentPlanIds($actor->isGuest() ? null : $actor);

        $data = array_map(function (Product $p) use ($groupNames, $current) {
            $gid = (int) $p->getAttribute('grants_group_id');
            return [
                'id'            => (int) $p->id,
                'name'          => $p->name,
                'slug'          => $p->slug,
                'description'   => $p->description,
                'features'      => $p->features,
                'price'         => (float) $p->price,
                'price_yearly'  => $p->getAttribute('price_yearly') !== null ? (float) $p->getAttribute('price_yearly') : null,
                'billing_cycle' => $p->billing_cycle ?? 'one_time',
                'image'         => $p->image,
                'grants_group'  => $gid > 0 ? ($groupNames[$gid] ?? null) : null,
                'is_current'    => in_array((int) $p->id, $current, true),
            ];
        }, $products->all());

        return new JsonResponse(['data' => $data]);
    }
}
