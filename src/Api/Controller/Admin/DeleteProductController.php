<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

/**
 * "Delete" semanticamente é **archive**: marca o produto como `active=false`
 * mas mantém a row pra preservar integridade de FK (`order_items.product_id`,
 * `subscriptions.product_id`, `cart_items.product_id`). Hard-delete causaria
 * loss de histórico de compras.
 *
 * Devolvemos 200 com `{archived:true, hard_deleted:false}` em vez de 204
 * vazio pra deixar o contrato explícito — antes a UI/integração via 204 e
 * achava que era hard-delete, mas a row continuava no DB com produto
 * arquivado (era o root cause do INFO-3 reportado anteriormente onde o
 * check `has_products` da categoria delete não pegava o flag).
 */
class DeleteProductController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();
        $product->active = false;
        $product->save();
        return new JsonResponse(['data' => [
            'id'           => $product->id,
            'archived'     => true,
            'hard_deleted' => false,
        ]]);
    }
}
