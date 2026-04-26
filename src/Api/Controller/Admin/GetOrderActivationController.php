<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;

class GetOrderActivationController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $orderId = (int) ($request->getQueryParams()['order_id'] ?? 0);
        $order   = Order::with('items.product')->find($orderId);
        if (! $order) throw new RouteNotFoundException();

        // Coleta product_ids dos itens de serviço com manual_activation
        $productIds = $order->items
            ->filter(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation)
            ->pluck('product.id')
            ->unique()
            ->values();

        // Campos template do produto (pega os do primeiro produto, suficiente
        // para pedidos com um serviço; para multi-serviço, poderia expandir)
        $fields = $productIds->isNotEmpty()
            ? ActivationField::whereIn('product_id', $productIds)
                ->orderBy('product_id')
                ->orderBy('sort_order')
                ->get()
                ->map(fn ($f) => [
                    'id'                     => $f->id,
                    'product_id'             => $f->product_id,
                    'label'                  => $f->label,
                    'type'                   => $f->type,
                    'required'               => (bool) $f->required,
                    'prompt_at_checkout'     => (bool) $f->prompt_at_checkout,
                    'sort_order'             => $f->sort_order,
                    'instruction_image_url'  => $f->instructionImageUrl(),
                ])
            : collect();

        $activation = OrderActivation::with('values')->where('order_id', $orderId)->first();

        return new JsonResponse([
            'data' => [
                'has_manual_activation' => $productIds->isNotEmpty(),
                'fields'                => $fields->values(),
                'activation'            => $activation ? [
                    'id'           => $activation->id,
                    'status'       => $activation->status,
                    'admin_notes'  => $activation->admin_notes,
                    'activated_at' => $activation->activated_at?->toIso8601String(),
                    'values'       => $activation->values->map(fn ($v) => [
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
            ],
        ]);
    }
}
