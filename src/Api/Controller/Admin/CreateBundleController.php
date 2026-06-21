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

        if ($name === '' || mb_strlen($name) > 180) {
            return new JsonResponse(['error' => 'invalid_name'], 422);
        }
        if ($price < 0) {
            return new JsonResponse(['error' => 'invalid_price'], 422);
        }

        $items = $this->normalizeProductsInput($body['products'] ?? []);
        if (is_string($items)) {
            return new JsonResponse(['error' => $items], 422);
        }
        if (count($items) < 2) {
            return new JsonResponse(['error' => 'min_two_products'], 422);
        }

        $productIds = array_column($items, 'product_id');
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
            $sync[$it['product_id']] = ['quantity' => $it['quantity']];
        }
        $bundle->products()->sync($sync);

        return new JsonResponse(['data' => ['id' => $bundle->id, 'slug' => $bundle->slug]], 201);
    }

    /**
     * Valida estritamente o shape de `products[]`. Cada entrada precisa ser
     * um objeto `{product_id, quantity?}` — antes esta rota aceitava silenciosamente
     * o array legado `[25, 26]` e salvava o bundle com ZERO produtos atrelados
     * (a UI nova posta no shape novo; integrações antigas saíam órfãs).
     *
     * @return list<array{product_id: int, quantity: int}>|string Lista normalizada
     *         OU código de erro string para devolver ao cliente.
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
