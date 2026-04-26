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

class ShowOrderController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $order = Order::with('items')->find($id);
        if (! $order) throw new RouteNotFoundException();
        if ($order->user_id !== $actor->id && ! $actor->isAdmin()) {
            throw new PermissionDeniedException();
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
                    'id'               => $it->id,
                    'product_id'       => $it->product_id,
                    'product_name'     => $it->product?->name ?? $it->product_name,
                    'product_type'     => $currentType,
                    'product_image'    => $it->product?->image,
                    'package_name'     => $packageName,
                    'slug'             => $it->product?->slug,
                    'is_composer'      => $isComposer,
                    'is_service'       => $isService,
                    'is_pool'          => $isPool,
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
