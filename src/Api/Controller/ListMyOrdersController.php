<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;

class ListMyOrdersController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $orders = Order::with(['items.product'])
            ->where('user_id', $actor->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn($o) => [
                'id'             => $o->id,
                'reference'      => $o->reference,
                'status'         => $o->status,
                'payment_status' => $o->payment_status,
                'payment_method' => $o->payment_method,
                'currency'       => $o->currency,
                'total'          => (float) $o->total,
                'created_at'     => $o->created_at?->toIso8601String(),
                'paid_at'        => $o->paid_at?->toIso8601String(),
                'updated_at'     => $o->updated_at?->toIso8601String(),
                'items_count'    => $o->items->count(),
                'items'          => $o->items->map(fn ($it) => [
                    'id'           => $it->id,
                    'product_id'   => $it->product_id,
                    'product_name' => $it->product?->name ?? $it->product_name,
                    'product_type' => $it->product?->type,
                    'product_image'=> $it->product?->image,
                    'package_name' => $it->product?->package_name,
                    'slug'         => $it->product?->slug,
                    'quantity'     => (int) $it->quantity,
                    'price'        => (float) $it->price,
                ])->values(),
            ]);

        return new JsonResponse(['data' => $orders]);
    }
}
