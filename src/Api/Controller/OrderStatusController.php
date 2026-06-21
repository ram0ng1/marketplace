<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;

class OrderStatusController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $query  = $request->getQueryParams();
        $id     = (int) ($query['id'] ?? 0);
        if ($id <= 0) throw new RouteNotFoundException();

        $order = Order::select(['id', 'user_id', 'stripe_session_id', 'reference', 'status'])
            ->find($id);
        if (! $order) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        $isOwner = ! $actor->isGuest()
            && (int) $actor->id === (int) $order->user_id;
        $isAdmin = ! $actor->isGuest() && $actor->isAdmin();

        $providedSession   = (string) ($query['session_id'] ?? '');
        $providedReference = (string) ($query['reference']  ?? '');

        $sessionOk = $providedSession   !== ''
            && is_string($order->stripe_session_id)
            && hash_equals($order->stripe_session_id, $providedSession);
        $referenceOk = $providedReference !== ''
            && is_string($order->reference)
            && hash_equals($order->reference, $providedReference);

        if (! $isOwner && ! $isAdmin && ! $sessionOk && ! $referenceOk) {
            throw new RouteNotFoundException();
        }

        $order = Order::with('items.product')->find($id);

        return new JsonResponse(['data' => [
            'id'             => $order->id,
            'reference'      => $order->reference,
            'status'         => $order->status,
            'payment_status' => $order->payment_status,
            'currency'       => $order->currency,
            'subtotal'       => (float) $order->subtotal,
            'shipping_cost'  => (float) $order->shipping_cost,
            'total'          => (float) $order->total,
            'created_at'     => $order->created_at?->toIso8601String(),
            'paid_at'        => $order->paid_at?->toIso8601String(),
            'items'          => $order->items->map(fn($it) => [
                'id'                => $it->id,
                'product_id'        => $it->product_id,
                'product_name'      => $it->product_name,
                'product_type'      => $it->product_type,
                'quantity'          => $it->quantity,
                'price'             => (float) $it->price,
                'package_name'      => $it->product?->package_name,
                'billing_cycle'     => $it->product?->billing_cycle ?? 'one_time',
                'manual_activation' => (bool) $it->product?->manual_activation,
            ]),
        ]]);
    }
}
