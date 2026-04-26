<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderActivation;

class ShowOrderController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $order = Order::with('items.product', 'activation.values.field')->find($id);
        if (! $order) throw new RouteNotFoundException();
        if ($order->user_id !== $actor->id && ! $actor->isAdmin()) {
            throw new PermissionDeniedException();
        }

        // Lazy: cria OrderActivation pending se o pedido tem item com
        // manual_activation e ainda não tem activation registrada. Cobre
        // Orders pagas ANTES do OrderObserver passar a criar isso
        // automaticamente — sem este lazy, o admin não vê o pedido na aba
        // "Ativações manuais" e o cliente vê só o card pending sintético.
        if ($order->payment_status === 'paid' && ! $order->activation) {
            $hasManual = $order->items
                ->contains(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation);
            if ($hasManual) {
                OrderActivation::firstOrCreate(
                    ['order_id' => $order->id],
                    ['status'   => 'pending']
                );
                $order->load('activation.values.field');
            }
        }

        return new JsonResponse(['data' => [
            'id'             => $order->id,
            'reference'      => $order->reference,
            'status'         => $order->status,
            'payment_status' => $order->payment_status,
            'currency'       => $order->currency,
            'subtotal'       => (float) $order->subtotal,
            'shipping_cost'  => (float) $order->shipping_cost,
            'total'          => (float) $order->total,
            'full_name'      => $order->full_name,
            'email'          => $order->email,
            'phone'          => $order->phone,
            'address1'       => $order->address1,
            'address2'       => $order->address2,
            'city'           => $order->city,
            'postcode'       => $order->postcode,
            'country'        => $order->country,
            'notes'          => $order->notes,
            'created_at'     => $order->created_at?->toIso8601String(),
            'paid_at'        => $order->paid_at?->toIso8601String(),
            'shipped_at'     => $order->shipped_at?->toIso8601String(),
            'delivered_at'   => $order->delivered_at?->toIso8601String(),
            'activation'     => $order->activation ? [
                'status'       => $order->activation->status,
                'activated_at' => $order->activation->activated_at?->toIso8601String(),
                // Observação do admin (visível ao cliente) — exposta tanto
                // no estado activated quanto pending: é o canal pelo qual o
                // admin pode comunicar-se com o cliente sem mandar e-mail.
                'admin_notes'  => $order->activation->admin_notes,
                'values'       => $order->activation->values->map(fn ($v) => [
                    'label'                 => $v->label,
                    'value'                 => $v->value,
                    'instruction_image_url' => $v->field?->instructionImageUrl(),
                    'sort_order'            => $v->sort_order,
                ]),
            ] : null,
            'items'          => $order->items->map(function ($it) use ($order) {
                $it->loadMissing('product');
                // product_type do DB em order_items pode estar desatualizado;
                // o type ATUAL do produto é fonte da verdade.
                $currentType = $it->product?->type ?? $it->product_type;
                $packageName = $it->product?->package_name;
                $isComposer  = ! empty($packageName);
                $isService   = $currentType === 'service';
                $isPool      = (bool) $it->product?->isUniquePerBuyer();
                return [
                    'id'                => $it->id,
                    'product_id'        => $it->product_id,
                    'product_name'      => $it->product?->name ?? $it->product_name,
                    'product_type'      => $currentType,
                    'product_image'     => $it->product?->image,
                    'package_name'      => $packageName,
                    'slug'              => $it->product?->slug,
                    'is_composer'       => $isComposer,
                    'is_service'        => $isService,
                    'is_pool'           => $isPool,
                    'manual_activation' => $isService && (bool) $it->product?->manual_activation,
                    'quantity'         => $it->quantity,
                    'price'            => (float) $it->price,
                    'download_count'   => $it->download_count,
                    'download_limit'   => $isPool ? 0 : $it->download_limit,
                    // Pool: ignora canDownload (não tem limit). Item revogado
                    // (refund) é bloqueado pelo flag de revoked no order_item.
                    'can_download'     => $currentType === 'digital'
                        && ! $isComposer
                        && ! $isService
                        && $order->payment_status === 'paid'
                        && ! $it->license_revoked_at
                        && ($isPool || $it->canDownload()),
                ];
            }),
        ]]);
    }
}
