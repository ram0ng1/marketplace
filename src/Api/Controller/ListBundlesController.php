<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Bundle;

/**
 * Lista pública de bundles ativos. Usada para renderizar cards na loja
 * (DiscoverView/ShopPage) ao lado dos produtos individuais.
 */
class ListBundlesController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');

        $rows = Bundle::with('products')
            ->where('active', true)
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
            // Se a venda de produtos físicos está desativada e o bundle
            // contém pelo menos um produto físico, ele some da loja —
            // evita oferecer um pacote que o cliente não consegue
            // efetivamente comprar (item físico bloqueia o checkout).
            ->reject(function (Bundle $b) use ($physicalEnabled) {
                if ($physicalEnabled) return false;
                return $b->products->contains(fn ($p) => $p->type === 'physical');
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
