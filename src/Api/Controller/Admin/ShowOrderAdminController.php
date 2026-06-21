<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;

class ShowOrderAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $o = Order::with('items.product', 'user', 'activation.values')->find($id);
        if (! $o) throw new RouteNotFoundException();

        $hasManualActivation = $o->items->contains(
            fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation
        );

        $act = $o->activation;

        return new JsonResponse(['data' => [
            'id'                    => $o->id,
            'reference'             => $o->reference,
            'user_id'               => $o->user_id,
            'customer'              => $o->user?->username ?? $o->full_name,
            'full_name'             => $o->full_name,
            'email'                 => $o->email,
            'phone'                 => $o->phone,
            'address1'              => $o->address1,
            'address2'              => $o->address2,
            'city'                  => $o->city,
            'postcode'              => $o->postcode,
            'country'               => $o->country,
            'notes'                 => $o->notes,
            'currency'              => $o->currency,
            'subtotal'              => (float) $o->subtotal,
            'shipping_cost'         => (float) $o->shipping_cost,
            'total'                 => (float) $o->total,
            'payment_method'        => $o->payment_method,
            'payment_status'        => $o->payment_status,
            'status'                => $o->status,
            'created_at'            => $o->created_at?->toIso8601String(),
            'paid_at'               => $o->paid_at?->toIso8601String(),
            'shipped_at'            => $o->shipped_at?->toIso8601String(),
            'delivered_at'          => $o->delivered_at?->toIso8601String(),
            'has_manual_activation' => $hasManualActivation,
            'activation'            => $act ? [
                'id'           => $act->id,
                'status'       => $act->status,
                'admin_notes'  => $act->admin_notes,
                'activated_at' => $act->activated_at?->toIso8601String(),
                'values'       => $act->values->map(fn ($v) => [
                    'id'         => $v->id,
                    'field_id'   => $v->field_id,
                    'label'      => $v->label,
                    'value'      => $v->value,
                    'image_path' => $v->image_path,
                    'image_url'  => $v->image_path
                        ? '/assets/marketplace/activation/' . basename($v->image_path)
                        : null,
                    'sort_order' => $v->sort_order,
                ]),
            ] : null,
            'items'                 => $o->items->map(fn ($it) => [
                'id'                   => $it->id,
                'product_id'           => $it->product_id,
                'product_name'         => $it->product?->name ?? $it->product_name,
                'product_type'         => $it->product?->type ?? $it->product_type,
                'manual_activation'    => (bool) $it->product?->manual_activation,
                'quantity'             => $it->quantity,
                'price'                => (float) $it->price,
                'download_count'       => $it->download_count,
                'download_limit'       => $it->download_limit,
            ]),
        ]]);
    }
}
