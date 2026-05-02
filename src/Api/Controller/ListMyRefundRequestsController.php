<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\RefundRequest;

/**
 * GET /api/marketplace/my/refund-requests
 *   ?order_id=N (opcional — só do pedido N)
 *
 * Lista solicitações do próprio usuário pra exibir histórico no /my/orders/{id}.
 */
class ListMyRefundRequestsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $orderId = (int) ($request->getQueryParams()['order_id'] ?? 0);

        $q = RefundRequest::with('orderItem.product')
            ->where('user_id', $actor->id)
            ->orderByDesc('created_at');

        if ($orderId > 0) {
            $q->where('order_id', $orderId);
        }

        $items = $q->limit(50)->get()->map(fn ($r) => [
            'id'             => $r->id,
            'order_id'       => $r->order_id,
            'order_item_id'  => $r->order_item_id,
            'product_name'   => $r->orderItem?->product?->name,
            'reason'         => $r->reason,
            'status'         => $r->status,
            'admin_response' => $r->admin_response,
            'refund_amount'  => $r->refund_amount !== null ? (float) $r->refund_amount : null,
            'created_at'     => $r->created_at?->toIso8601String(),
            'decided_at'     => $r->decided_at?->toIso8601String(),
        ])->values();

        return new JsonResponse(['data' => $items]);
    }
}
