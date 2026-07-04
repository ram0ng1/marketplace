<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;

/**
 * Atualiza o estoque de vários produtos numa tacada (gestão em lote). Recebe
 * `items: [{id, stock}, ...]`; valida o SHAPE antes de qualquer coisa (§64) e
 * grava tudo numa transação (§62). Admin-only via AbstractAdminController.
 */
class BatchUpdateStockController extends AbstractAdminController
{
    private const MAX_ITEMS = 500;

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();
        $items = $body['items'] ?? null;
        if (! is_array($items) || $items === []) {
            return new JsonResponse(['error' => 'invalid_shape'], 422);
        }
        if (count($items) > self::MAX_ITEMS) {
            return new JsonResponse(['error' => 'too_many_items'], 422);
        }

        $updated = 0;
        Product::query()->getConnection()->transaction(function () use ($items, &$updated) {
            foreach ($items as $it) {
                if (! is_array($it) || ! isset($it['id'])) {
                    continue;
                }
                $pid = (int) $it['id'];
                if ($pid <= 0) {
                    continue;
                }
                $product = Product::query()->find($pid);
                if ($product === null) {
                    continue;
                }
                $product->stock = max(0, (int) ($it['stock'] ?? 0));
                $product->save();
                $updated++;
            }
        });

        return new JsonResponse(['data' => ['updated' => $updated]]);
    }
}
