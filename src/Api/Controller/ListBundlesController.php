<?php

namespace Ramon\Marketplace\Api\Controller;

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
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $rows = Bundle::with('products')
            ->where('active', true)
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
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
            ]);

        return new JsonResponse(['data' => $rows]);
    }
}
