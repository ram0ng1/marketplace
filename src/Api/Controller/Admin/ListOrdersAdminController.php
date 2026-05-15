<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class ListOrdersAdminController extends AbstractAdminController
{
    /** Estados aceitos no filtro. Allowlist evita `?status=__internal_state`
     * exotic. Match com o enum do Order. */
    protected const ALLOWED_STATUS         = ['Pending','Processing','Shipped','Delivered','Cancelled','Refunded'];
    protected const ALLOWED_PAYMENT_STATUS = ['pending','paid','failed','refunded'];

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $query = Order::with('user')->orderByDesc('created_at');

        if (!empty($q['status']) && in_array($q['status'], self::ALLOWED_STATUS, true)) {
            $query->where('status', $q['status']);
        }
        if (!empty($q['payment_status']) && in_array($q['payment_status'], self::ALLOWED_PAYMENT_STATUS, true)) {
            $query->where('payment_status', $q['payment_status']);
        }
        if (!empty($q['search'])) {
            // Escape de %, _, \ — sem isso, atacante (ou admin com URL
            // bookmarkada) match arbitrário com `?search=%`.
            $needle = str_replace(['\\','%','_'], ['\\\\','\\%','\\_'], (string) $q['search']);
            $s = '%' . $needle . '%';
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
