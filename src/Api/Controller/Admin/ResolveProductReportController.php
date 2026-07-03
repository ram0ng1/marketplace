<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductReport;

/**
 * Decide uma denúncia na fila de moderação: muda o status
 * (reviewing/resolved/dismissed), grava a nota do moderador + quem tratou.
 * Quando `deactivate_product` vem verdadeiro numa resolução, desativa o produto
 * denunciado (takedown). Admin-only via AbstractAdminController.
 */
class ResolveProductReportController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $report = ProductReport::query()->find($id);
        if ($report === null) {
            throw new RouteNotFoundException();
        }

        $body = (array) $request->getParsedBody();
        $status = (string) ($body['status'] ?? '');
        if (! in_array($status, ProductReport::STATUSES, true)) {
            return new JsonResponse(['error' => 'invalid_status'], 422);
        }

        $report->status = $status;
        if (array_key_exists('resolution_note', $body)) {
            $note = trim((string) $body['resolution_note']);
            $report->resolution_note = $note !== '' ? mb_substr($note, 0, 2000) : null;
        }

        $isDecision = in_array($status, [ProductReport::STATUS_RESOLVED, ProductReport::STATUS_DISMISSED], true);
        if ($isDecision) {
            $report->handled_by = (int) $actor->id;
            $report->handled_at = Carbon::now();
        }
        $report->save();

        $productDeactivated = false;
        if ($status === ProductReport::STATUS_RESOLVED && filter_var($body['deactivate_product'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $product = Product::query()->find((int) $report->product_id);
            if ($product !== null && (bool) $product->active) {
                $product->active = false;
                $product->save();
                $productDeactivated = true;
            }
        }

        return new JsonResponse(['data' => [
            'id'                 => (int) $report->id,
            'status'             => $report->status,
            'product_deactivated' => $productDeactivated,
        ]]);
    }
}
