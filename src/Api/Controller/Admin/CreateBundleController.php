<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\Product;

class CreateBundleController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body  = $request->getParsedBody() ?? [];
        $name  = trim((string) ($body['name'] ?? ''));
        $price = (float) ($body['price'] ?? 0);
        $items = (array) ($body['products'] ?? []);

        if ($name === '' || mb_strlen($name) > 180) {
            return new JsonResponse(['error' => 'invalid_name'], 422);
        }
        if ($price < 0) {
            return new JsonResponse(['error' => 'invalid_price'], 422);
        }
        if (count($items) < 2) {
            return new JsonResponse(['error' => 'min_two_products'], 422);
        }

        // Bundles só aceitam one-time (sem assinaturas), pra não conflitar
        // com a regra "uma sub por checkout" e fluxo de Subscription.
        $productIds = array_map('intval', array_column($items, 'product_id'));
        $products = Product::whereIn('id', $productIds)->get()->keyBy('id');
        foreach ($productIds as $pid) {
            $p = $products[$pid] ?? null;
            if (! $p) return new JsonResponse(['error' => 'product_not_found', 'id' => $pid], 422);
            if (method_exists($p, 'isSubscription') && $p->isSubscription()) {
                return new JsonResponse(['error' => 'subscription_in_bundle', 'id' => $pid], 422);
            }
        }

        $bundle = new Bundle([
            'name'        => $name,
            'slug'        => Bundle::generateSlug($name),
            'description' => $body['description'] ?? null,
            'image'       => $body['image'] ?? null,
            'price'       => $price,
            'active'      => (bool) ($body['active'] ?? true),
            'sort_order'  => (int) ($body['sort_order'] ?? 0),
        ]);
        $bundle->save();

        $sync = [];
        foreach ($items as $it) {
            $pid = (int) ($it['product_id'] ?? 0);
            $qty = max(1, (int) ($it['quantity'] ?? 1));
            if ($pid > 0) $sync[$pid] = ['quantity' => $qty];
        }
        $bundle->products()->sync($sync);

        return new JsonResponse(['data' => ['id' => $bundle->id, 'slug' => $bundle->slug]], 201);
    }
}
