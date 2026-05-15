<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class ListOrdersAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $query = Order::with('user')->orderByDesc('created_at');

        if (!empty($q['status']))         $query->where('status', $q['status']);
        if (!empty($q['payment_status'])) $query->where('payment_status', $q['payment_status']);
        if (!empty($q['search'])) {
            $s = '%' . $q['search'] . '%';
            $query->where(fn($w) => $w
                ->where('reference', 'like', $s)
                ->orWhere('full_name', 'like', $s)
                ->orWhere('email', 'like', $s));
        }

        $limit  = min(200, max(1, (int) ($q['limit']  ?? 50)));
        $offset = max(0, (int) ($q['offset'] ?? 0));
        $total  = (clone $query)->count();

        $rows = $query->offset($offset)->limit($limit)->get()->map(fn($o) => [
            'id'             => $o->id,
            'reference'      => $o->reference,
            'status'         => $o->status,
            'payment_status' => $o->payment_status,
            'currency'       => $o->currency,
            'total'          => (float) $o->total,
            'customer'       => $o->user?->username ?? $o->full_name,
            'email'          => $o->email,
            'created_at'     => $o->created_at?->toIso8601String(),
        ]);

        return new JsonResponse(['data' => $rows, 'total' => $total]);
    }
}
