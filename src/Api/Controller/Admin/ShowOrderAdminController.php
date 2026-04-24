<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class ShowOrderAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $o = Order::with('items', 'user')->find($id);
        if (! $o) throw new RouteNotFoundException();

        return new JsonResponse(['data' => [
            'id'             => $o->id,
            'reference'      => $o->reference,
            'user_id'        => $o->user_id,
            'customer'       => $o->user?->username ?? $o->full_name,
            'full_name'      => $o->full_name,
            'email'          => $o->email,
            'phone'          => $o->phone,
            'address1'       => $o->address1,
            'address2'       => $o->address2,
            'city'           => $o->city,
            'postcode'       => $o->postcode,
            'country'        => $o->country,
            'notes'          => $o->notes,
            'currency'       => $o->currency,
            'subtotal'       => (float) $o->subtotal,
            'shipping_cost'  => (float) $o->shipping_cost,
            'total'          => (float) $o->total,
            'payment_method' => $o->payment_method,
            'payment_status' => $o->payment_status,
            'status'         => $o->status,
            'created_at'     => $o->created_at?->toIso8601String(),
            'paid_at'        => $o->paid_at?->toIso8601String(),
            'shipped_at'     => $o->shipped_at?->toIso8601String(),
            'delivered_at'   => $o->delivered_at?->toIso8601String(),
            'items'          => $o->items->map(fn($it) => [
                'id'             => $it->id,
                'product_id'     => $it->product_id,
                'product_name'   => $it->product_name,
                'product_type'   => $it->product_type,
                'quantity'       => $it->quantity,
                'price'          => (float) $it->price,
                'download_count' => $it->download_count,
                'download_limit' => $it->download_limit,
            ]),
        ]]);
    }
}
