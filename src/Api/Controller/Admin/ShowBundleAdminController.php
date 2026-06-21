<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;

/**
 * Espelha o shape do `ListBundlesController` para um único bundle. Antes
 * desta rota, `GET /admin/bundles/{id}` retornava 405 (PATCH e DELETE
 * tinham handler mas GET não), forçando integrações a fazer fetch do
 * index inteiro só pra rehidratar uma row.
 */
class ShowBundleAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $bundle = Bundle::with(['products' => fn ($q) => $q->withPivot('quantity')])->find($id);
        if (! $bundle) {
            throw new RouteNotFoundException();
        }

        return new JsonResponse(['data' => [
            'id'          => $bundle->id,
            'name'        => $bundle->name,
            'slug'        => $bundle->slug,
            'description' => $bundle->description,
            'image'       => $bundle->image,
            'price'       => (float) $bundle->price,
            'active'      => (bool) $bundle->active,
            'sort_order'  => $bundle->sort_order,
            'products'    => $bundle->products->map(fn ($p) => [
                'id'           => $p->id,
                'name'         => $p->name,
                'slug'         => $p->slug,
                'type'         => $p->type,
                'price'        => (float) $p->price,
                'image'        => $p->image,
                'quantity'     => (int) ($p->pivot->quantity ?? 1),
            ])->values(),
        ]]);
    }
}
