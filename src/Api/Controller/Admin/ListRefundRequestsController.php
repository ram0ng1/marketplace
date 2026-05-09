<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\RefundRequest;

/**
 * GET /api/marketplace/admin/refund-requests
 *   ?status=pending|approved|denied|cancelled|all
 *
 * Painel de fila pra admin avaliar. Default: status=pending. Inclui contagem
 * total de pendentes em meta.pending_count pra badge no nav.
 */
class ListRefundRequestsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $status = (string) ($request->getQueryParams()['status'] ?? 'pending');

        $q = RefundRequest::with('user', 'order.items', 'orderItem.product', 'decidedBy')
            ->orderByDesc('created_at');

        if ($status !== 'all') {
            $q->where('status', $status);
        }

        $items = $q->limit(200)->get()->map(fn ($r) => [
            'id'              => $r->id,
            'user_id'         => $r->user_id,
            'user_name'       => $r->user?->display_name ?? $r->user?->username,
            'user_email'      => $r->user?->email,
            'order_id'        => $r->order_id,
            'order_reference' => $r->order?->reference,
            'order_total'     => $r->order ? (float) $r->order->total : null,
            'order_paid_at'   => $r->order?->paid_at?->toIso8601String(),
            'order_item_id'   => $r->order_item_id,
            'product_name'    => $r->orderItem?->product?->name
                                  ?? $r->orderItem?->product_name,
            'product_type'    => $r->orderItem?->product_type
                                  ?? $r->orderItem?->product?->type,
            'reason'          => $r->reason,
            'status'          => $r->status,
            'admin_response'  => $r->admin_response,
            'refund_amount'   => $r->refund_amount !== null ? (float) $r->refund_amount : null,
            'stripe_refund_id' => $r->stripe_refund_id,
            'revoked_license' => $r->revoked_license,
            'decided_by_name' => $r->decidedBy?->display_name ?? $r->decidedBy?->username,
            'decided_at'      => $r->decided_at?->toIso8601String(),
            'created_at'      => $r->created_at?->toIso8601String(),
        ])->values();

        $pendingCount = RefundRequest::where('status', RefundRequest::STATUS_PENDING)->count();

        return new JsonResponse([
            'data' => $items,
            'meta' => ['pending_count' => $pendingCount],
        ]);
    }
}
