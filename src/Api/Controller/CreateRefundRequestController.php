<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\ValidationException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\RefundRequest;

/**
 * POST /api/marketplace/my/orders/{id}/refund-request
 * body: { reason: string, order_item_id?: int }
 *
 * Cliente abre uma solicitação. Validações:
 *   - Sistema habilitado (marketplace.refund_requests_enabled)
 *   - Pedido pertence ao actor e está pago
 *   - Dentro da janela (paid_at + window_days)
 *   - Sem solicitação pendente para o mesmo (order_id, order_item_id)
 *   - reason >= 10 chars (pra evitar abertura em massa sem contexto)
 */
class CreateRefundRequestController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        if (! (bool) $this->settings->get('marketplace.refund_requests_enabled', '1')) {
            return new JsonResponse(['error' => 'refund_requests_disabled'], 422);
        }

        $orderId = (int) ($request->getQueryParams()['id'] ?? 0);
        $body    = (array) $request->getParsedBody();
        $reason  = trim((string) ($body['reason'] ?? ''));
        $itemId  = isset($body['order_item_id']) ? (int) $body['order_item_id'] : null;

        $order = Order::with('items')->find($orderId);
        if (! $order) throw new RouteNotFoundException();
        if ($order->user_id !== $actor->id) throw new PermissionDeniedException();

        if ($order->payment_status !== 'paid') {
            return new JsonResponse(['error' => 'order_not_paid'], 422);
        }

        // Janela: paid_at + N dias. Sem paid_at, usa created_at como fallback.
        $window = (int) $this->settings->get('marketplace.refund_request_window_days', '14');
        $startedAt = $order->paid_at ?? $order->created_at;
        if (! $startedAt || $startedAt->copy()->addDays($window)->isPast()) {
            return new JsonResponse(['error' => 'window_expired', 'window_days' => $window], 422);
        }

        if (mb_strlen($reason) < 10) {
            throw new ValidationException(['reason' => 'too_short']);
        }
        if (mb_strlen($reason) > 2000) {
            $reason = mb_substr($reason, 0, 2000);
        }

        // Item específico: precisa pertencer ao pedido. Se não enviou, é
        // pedido inteiro (order_item_id = NULL).
        if ($itemId !== null) {
            if (! $order->items->firstWhere('id', $itemId)) {
                throw new ValidationException(['order_item_id' => 'invalid']);
            }
        }

        // Idempotência: 1 solicitação pendente por (order, item).
        $existing = RefundRequest::where('order_id', $orderId)
            ->where('order_item_id', $itemId)
            ->where('status', RefundRequest::STATUS_PENDING)
            ->first();
        if ($existing) {
            return new JsonResponse(['error' => 'already_pending', 'id' => $existing->id], 422);
        }

        $req = RefundRequest::create([
            'user_id'       => $actor->id,
            'order_id'      => $orderId,
            'order_item_id' => $itemId,
            'reason'        => $reason,
            'status'        => RefundRequest::STATUS_PENDING,
        ]);

        return new JsonResponse(['data' => [
            'id'         => $req->id,
            'status'     => $req->status,
            'created_at' => $req->created_at?->toIso8601String(),
        ]], 201);
    }
}
