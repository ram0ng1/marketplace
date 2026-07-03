<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ProductReport;

/**
 * Fila de moderação: lista as denúncias de produto para o admin, filtrando por
 * status (default `pending`; `all` traz tudo). Junta produto + denunciante para
 * exibir nome/username sem N+1. `orderByDesc`/join rebaixam para Query\Builder,
 * então itera por stdClass (padrão do codebase §SellerStats).
 */
class ListProductReportsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $status = (string) ($q['status'] ?? ProductReport::STATUS_PENDING);

        $query = ProductReport::query()
            ->leftJoin('marketplace_products as p', 'p.id', '=', 'marketplace_product_reports.product_id')
            ->leftJoin('users as u', 'u.id', '=', 'marketplace_product_reports.reporter_id');

        if (in_array($status, ProductReport::STATUSES, true)) {
            $query->where('marketplace_product_reports.status', $status);
        }

        $rows = $query
            ->orderByDesc('marketplace_product_reports.id')
            ->limit(300)
            ->get([
                'marketplace_product_reports.id',
                'marketplace_product_reports.product_id',
                'marketplace_product_reports.reason',
                'marketplace_product_reports.details',
                'marketplace_product_reports.status',
                'marketplace_product_reports.resolution_note',
                'marketplace_product_reports.handled_at',
                'marketplace_product_reports.created_at',
                'p.name as product_name',
                'p.slug as product_slug',
                'p.active as product_active',
                'u.username as reporter_username',
            ]);

        $items = [];
        foreach ($rows as $row) {
            $items[] = [
                'id'                => (int) $row->id,
                'product_id'        => (int) $row->product_id,
                'product_name'      => $row->product_name,
                'product_slug'      => $row->product_slug,
                'product_active'    => (bool) $row->product_active,
                'reporter_username' => $row->reporter_username,
                'reason'            => $row->reason,
                'details'           => $row->details,
                'status'            => $row->status,
                'resolution_note'   => $row->resolution_note,
                'handled_at'        => $row->handled_at,
                'created_at'        => $row->created_at,
            ];
        }

        return new JsonResponse(['data' => $items]);
    }
}
