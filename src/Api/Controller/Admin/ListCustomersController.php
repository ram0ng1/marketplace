<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class ListCustomersController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q      = $request->getQueryParams();
        $limit  = max(1, min(200, (int) ($q['limit']  ?? 100)));
        $offset = max(0, (int) ($q['offset'] ?? 0));

        $rows = Order::query()
            ->from('marketplace_orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->selectRaw("
                o.user_id,
                COALESCE(u.username, o.full_name) as name,
                COALESCE(u.email, o.email) as email,
                COUNT(o.id) as orders_count,
                SUM(CASE WHEN o.payment_status = 'paid' THEN o.total ELSE 0 END) as total_spent,
                MAX(o.created_at) as last_order_at
            ")
            ->groupBy('o.user_id', 'u.username', 'u.email', 'o.full_name', 'o.email')
            ->orderByDesc('total_spent')
            ->offset($offset)
            ->limit($limit)
            ->get();

        return new JsonResponse(['data' => $rows]);
    }
}
