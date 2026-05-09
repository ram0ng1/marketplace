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

        if (array_key_exists('products', $body) && is_array($body['products'])) {
            $sync = [];
            foreach ($body['products'] as $it) {
                $pid = (int) ($it['product_id'] ?? 0);
                $qty = max(1, (int) ($it['quantity'] ?? 1));
                if ($pid > 0) $sync[$pid] = ['quantity' => $qty];
            }
            $bundle->products()->sync($sync);
        }

        return new JsonResponse(['data' => ['id' => $bundle->id]]);
    }
}
