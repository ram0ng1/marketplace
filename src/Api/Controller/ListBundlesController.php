<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ProductOwnership;

class ListBundlesController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        $actor = RequestUtil::getActor($request);
        $isAdmin = $actor && ! $actor->isGuest() && $actor->isAdmin();

        $bundles = Bundle::with('products')
            ->where('active', true)
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        // Posse batched: coleta todos os IDs de produtos privados de TODOS os
        // bundles e resolve a posse numa única query (ownedFromSet), em vez de
        // ~4 queries por produto privado dentro do loop de rejeição. Mesma
        // semântica do antigo owns() por produto, sem o N+1.
        $ownedSet = [];
        if (! $isAdmin) {
            $privateIds = $bundles
                ->pluck('products')
                ->flatten(1)
                ->where('visibility', Product::VISIBILITY_PRIVATE)
                ->pluck('id')
                ->unique()
                ->all();
            if ($privateIds) {
                $ownedSet = array_flip($this->ownership->ownedFromSet($actor, $privateIds));
            }
        }

        $rows = $bundles
            ->reject(function (Bundle $b) use ($physicalEnabled, $digitalEnabled, $poolEnabled, $composerEnabled, $isAdmin, $ownedSet) {
                foreach ($b->products as $p) {
                    if ($p->type === 'physical' && ! $physicalEnabled) return true;
                    if ($p->type === 'digital') {
                        $isPool = (bool) $p->unique_per_buyer;
                        $isComposer = ! $isPool && ! empty($p->package_name);
                        if ($isPool && ! $poolEnabled) return true;
                        if ($isComposer && ! $composerEnabled) return true;
                        if (! $isPool && ! $isComposer && ! $digitalEnabled) return true;
                    }
                    if ($p->visibility === Product::VISIBILITY_PRIVATE && ! $isAdmin) {
                        if (! isset($ownedSet[$p->id])) return true;
                    }
                }
                return false;
            })
            ->map(fn (Bundle $b) => [
                'id'           => $b->id,
                'name'         => $b->name,
                'slug'         => $b->slug,
                'description'  => $b->description,
                'image'        => $b->image,
                'price'        => (float) $b->price,
                'products_total' => (float) $b->products->sum(fn ($p) => $p->price * $p->pivot->quantity),
                'products'     => $b->products->map(fn ($p) => [
                    'id'           => $p->id,
                    'name'         => $p->name,
                    'slug'         => $p->slug,
                    'package_name' => $p->package_name,
                    'type'         => $p->type,
                    'image'        => $p->image,
                    'price'        => (float) $p->price,
                    'quantity'     => (int) $p->pivot->quantity,
                ])->values(),
            ])->values();

        return new JsonResponse(['data' => $rows]);
    }
}
