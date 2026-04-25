<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;

class ListBundlesController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $rows = Bundle::with('products')->orderByDesc('id')->get()
            ->map(fn (Bundle $b) => [
                'id'          => $b->id,
                'name'        => $b->name,
                'slug'        => $b->slug,
                'description' => $b->description,
                'image'       => $b->image,
                'price'       => (float) $b->price,
                'active'      => (bool) $b->active,
                'sort_order'  => (int) $b->sort_order,
                'created_at'  => $b->created_at?->toIso8601String(),
                'products'    => $b->products->map(fn ($p) => [
                    'id'           => $p->id,
                    'name'         => $p->name,
                    'price'        => (float) $p->price,
                    'type'         => $p->type,
                    'package_name' => $p->package_name,
                    'quantity'     => (int) $p->pivot->quantity,
                ])->values(),
                'products_total' => (float) $b->products->sum(fn ($p) => $p->price * $p->pivot->quantity),
            ]);

        return new JsonResponse(['data' => $rows]);
    }
}
