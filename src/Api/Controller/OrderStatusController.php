<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;

class OrderStatusController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $order = Order::with('items.product')->find($id);
        if (! $order) throw new RouteNotFoundException();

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
                // Sinaliza serviços com ativação manual pra UI poder
                // mostrar mensagem "ativação manual em andamento" em vez
                // do genérico "acesso ativado".
                'manual_activation' => (bool) $it->product?->manual_activation,
            ]),
        ]]);
    }
}
