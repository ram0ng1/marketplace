<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;

class UpdateBundleController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $bundle = Bundle::find($id);
        if (! $bundle) throw new RouteNotFoundException();

        $body = $request->getParsedBody() ?? [];

        if (array_key_exists('name', $body))        $bundle->name        = (string) $body['name'];
        if (array_key_exists('description', $body)) $bundle->description = (string) $body['description'];
        if (array_key_exists('image', $body))       $bundle->image       = $body['image'] ?: null;
        if (array_key_exists('price', $body))       $bundle->price       = (float) $body['price'];
        if (array_key_exists('active', $body))      $bundle->active      = (bool) $body['active'];
        if (array_key_exists('sort_order', $body))  $bundle->sort_order  = (int) $body['sort_order'];

        $bundle->save();

        if (array_key_exists('products', $body)) {
            $items = $this->normalizeProductsInput($body['products']);
            if (is_string($items)) {
                return new JsonResponse(['error' => $items], 422);
            }
            $sync = [];
            foreach ($items as $it) {
                $sync[$it['product_id']] = ['quantity' => $it['quantity']];
            }
            $bundle->products()->sync($sync);
        }

        return new JsonResponse(['data' => ['id' => $bundle->id]]);
    }

    /**
     * Mesmo contrato de `CreateBundleController::normalizeProductsInput`:
     * exige `[{product_id, quantity?}, ...]`. Em vez de aceitar silenciosamente
     * payload legado de IDs soltos `[25, 26]` e gravar relacionamento vazio,
     * devolve código de erro pro caller.
     *
     * @return list<array{product_id: int, quantity: int}>|string
     */
    protected function normalizeProductsInput(mixed $raw): array|string
    {
        if (! is_array($raw)) {
            return 'invalid_products_shape';
        }
        $normalized = [];
        foreach ($raw as $entry) {
            if (! is_array($entry) || ! isset($entry['product_id'])) {
                return 'invalid_products_shape';
            }
            $pid = (int) $entry['product_id'];
            if ($pid <= 0) {
                return 'invalid_product_id';
            }
            $normalized[] = [
                'product_id' => $pid,
                'quantity'   => max(1, (int) ($entry['quantity'] ?? 1)),
            ];
        }
        return $normalized;
    }
}
