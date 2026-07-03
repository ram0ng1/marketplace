<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Collection;

/**
 * Lista todas as coleções para o admin, com os ids dos produtos (na ordem do
 * pivot) para o form editar. Admin-only.
 */
class ListCollectionsAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $items = Collection::query()
            ->with(['products' => fn ($q) => $q->select('marketplace_products.id')->orderBy('marketplace_collection_product.position')])
            ->get()
            ->sortBy('position')
            ->values()
            ->map(fn (Collection $c) => [
                'id'          => (int) $c->id,
                'name'        => $c->name,
                'slug'        => $c->slug,
                'description' => $c->description,
                'active'      => (bool) $c->active,
                'position'    => (int) $c->position,
                'product_ids' => $c->products->pluck('id')->map(fn ($id) => (int) $id)->all(),
                'count'       => $c->products->count(),
            ])
            ->all();

        return new JsonResponse(['data' => $items]);
    }
}
