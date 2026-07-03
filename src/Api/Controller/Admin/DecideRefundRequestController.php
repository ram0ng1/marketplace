<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Foundation\ValidationException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\SellerSettlement;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

class DecideRefundRequestController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LicenseNotifier $notifier,
        protected LoggerInterface $logger,
        protected SellerSettlement $settlement,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

        $action = (string) ($body['action'] ?? '');
        $response = trim((string) ($body['admin_response'] ?? ''));

        if (! in_array($action, ['approve', 'deny'], true)) {
            return new JsonResponse(['error' => 'invalid_action'], 422);
        }
        if (mb_strlen($response) < 5) {
            throw new ValidationException(['admin_response' => 'too_short']);
        }

        $req = RefundRequest::with('order.items', 'orderItem')->find($id);
        if (! $req) throw new RouteNotFoundException();
        if (! $req->isPending()) {
            return new JsonResponse(['error' => 'already_decided', 'status' => $req->status], 422);
        }

        $req->admin_response = $response;
        $req->decided_by     = $actor->id;
        $req->decided_at     = Carbon::now();

        if ($action === 'deny') {
            $req->status = RefundRequest::STATUS_DENIED;
            $req->save();
            $this->logger->info('[marketplace] refund denied', [
                'request_id' => $req->id, 'admin_id' => $actor->id,
            ]);
            return $this->json($req);
        }

        $req->status = RefundRequest::STATUS_APPROVED;

        $maxRefundable = $req->orderItem
            ? (float) ($req->orderItem->price * $req->orderItem->quantity)
            : (float) $req->order->total;

        if (isset($body['refund_amount'])) {
            $requested = (float) $body['refund_amount'];
            if ($requested <= 0) {
                return new JsonResponse(['error' => 'invalid_amount'], 422);
            }
            $amount = min($requested, $maxRefundable);
        } else {
            $amount = $maxRefundable;
        }
        $req->refund_amount = $amount;

        $refundSucceeded = false;

        if (! empty($body['trigger_stripe']) && $req->order?->stripe_payment_intent) {
            try {
                $refundId = $this->stripe->refundPaymentIntent(
                    $req->order->stripe_payment_intent,
                    $amount,
                    'requested_by_customer',
                    'refund-request-'.$req->id,
                );
                $req->stripe_refund_id = $refundId;
                $refundSucceeded = (bool) $refundId;

                // Refund seller-aware: o comprador foi reembolsado pela conta
                // plataforma, então revertemos o Transfer do vendedor (clawback)
                // para o split bater. No-op se o item/pedido não tinha repasse.
                if ($req->order) {
                    $this->settlement->reverseForOrder($req->order, $req->order_item_id);
                }
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] stripe refund failed', [
                    'request_id' => $req->id, 'error' => $e->getMessage(),
                ]);
                return new JsonResponse([
                    'error' => 'stripe_refund_failed',
                    'message' => $e->getMessage(),
                ], 502);
            }
        }

        if ($req->order && abs($amount - (float) $req->order->total) < 0.01) {
            $req->order->payment_status = 'refunded';
            $req->order->status = 'Refunded';
            $req->order->save();
        }

        // Repasses ainda retidos em escrow deste pedido/item são cancelados: o
        // vendedor não recebe pelo que foi reembolsado e não há Transfer a
        // reverter, porque o dinheiro nunca saiu da conta plataforma. Roda mesmo
        // sem trigger_stripe (reembolso manual/externo) para não deixar um held
        // pendente que o job de liberação efetivaria depois.
        $order = $req->order_id ? Order::query()->find((int) $req->order_id) : null;
        if ($order !== null) {
            $this->settlement->cancelHeldForOrder($order, $req->order_item_id);
        }

        // Revogação acoplada ao movimento de dinheiro: assim que o reembolso é
        // efetivado na Stripe, revogamos por padrão o acesso dos itens
        // reembolsados. Um reembolso parcial/por item deixa o pedido como 'paid'
        // e não marca 'Refunded', então sem isto o comprador manteria o
        // download/licença do item já reembolsado (revokeRelatedLicenses revoga
        // exatamente o(s) item(ns) do reembolso — só o orderItem se for por item,
        // ou todos se for o pedido inteiro). O flag `revoke_license` continua
        // permitindo forçar a revogação manualmente.
        if ($refundSucceeded || ! empty($body['revoke_license'])) {
            $this->revokeRelatedLicenses($req);
            $req->revoked_license = true;
        }

        $req->save();

        $this->logger->info('[marketplace] refund approved', [
            'request_id' => $req->id, 'admin_id' => $actor->id,
            'amount' => $amount, 'stripe' => $req->stripe_refund_id,
        ]);

        return $this->json($req);
    }

    protected function revokeRelatedLicenses(RefundRequest $req): void
    {
        $items = $req->order_item_id
            ? collect([$req->orderItem])->filter()
            : ($req->order?->items ?? collect());

        foreach ($items as $item) {
            $sub = Subscription::where('order_id', $req->order_id)
                ->where('product_id', $item->product_id)
                ->first();
            if ($sub && $sub->license_revoked_at === null) {
                $sub->license_revoked_at = Carbon::now();
                $sub->revoked_by_admin = true;
                $sub->save();
                $this->notifier->notifyRevokedAll($sub, 'refunded');
            }

            if ($item instanceof OrderItem && $item->license_revoked_at === null) {
                $item->license_revoked_at = Carbon::now();
                $item->revoked_by_admin = true;
                $item->save();
                $this->notifier->notifyRevokedAll($item, 'refunded');
            }
        }
    }

    protected function json(RefundRequest $req): JsonResponse
    {
        return new JsonResponse(['data' => [
            'id'              => $req->id,
            'status'          => $req->status,
            'admin_response'  => $req->admin_response,
            'refund_amount'   => $req->refund_amount !== null ? (float) $req->refund_amount : null,
            'stripe_refund_id' => $req->stripe_refund_id,
            'revoked_license' => $req->revoked_license,
            'decided_at'      => $req->decided_at?->toIso8601String(),
        ]]);
    }
}
