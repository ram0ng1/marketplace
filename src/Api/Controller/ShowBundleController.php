<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Bundle;

class ShowBundleController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $slug = (string) ($request->getQueryParams()['slug'] ?? '');
        $bundle = Bundle::with('products.category', 'products.digital')
            ->where('slug', $slug)
            ->where('active', true)
            ->first();

        if (! $bundle) throw new RouteNotFoundException();

        // 404 quando o bundle contém item de tipo desabilitado — mesma
        // regra do listing. Admin pode editar o bundle no painel; só
        // some da loja pública.
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');

        foreach ($bundle->products as $p) {
            if ($p->type === 'physical' && ! $physicalEnabled) {
                throw new RouteNotFoundException();
            }
            if ($p->type === 'digital') {
                $isPool = (bool) $p->unique_per_buyer;
                if ($isPool && ! $poolEnabled) throw new RouteNotFoundException();
                if (! $isPool && ! $digitalEnabled) throw new RouteNotFoundException();
            }
        }

        return new JsonResponse(['data' => [
            'id'           => $bundle->id,
            'name'         => $bundle->name,
            'slug'         => $bundle->slug,
            'description'  => $bundle->description,
            'image'        => $bundle->image,
            'price'        => (float) $bundle->price,
            'products_total' => (float) $bundle->products->sum(fn ($p) => $p->price * $p->pivot->quantity),
            'created_at'   => $bundle->created_at?->toIso8601String(),
            'products'     => $bundle->products->map(fn ($p) => [
                'id'           => $p->id,
                'name'         => $p->name,
                'slug'         => $p->slug,
                'package_name' => $p->package_name,
                'type'         => $p->type,
                'image'        => $p->image,
                'price'        => (float) $p->price,
                'description'  => $p->description,
                'category'     => $p->category ? [
                    'id'   => $p->category->id,
                    'name' => $p->category->name,
                    'slug' => $p->category->slug,
                ] : null,
                'quantity'     => (int) $p->pivot->quantity,
            ])->values(),
        ]]);
    }
}
