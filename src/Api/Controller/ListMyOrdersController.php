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

        $orders = Order::with('items')
            ->where('user_id', $actor->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->map(fn($o) => [
                'id'             => $o->id,
                'reference'      => $o->reference,
                'status'         => $o->status,
                'payment_status' => $o->payment_status,
                'currency'       => $o->currency,
                'total'          => (float) $o->total,
                'created_at'     => $o->created_at?->toIso8601String(),
                'items_count'    => $o->items->count(),
            ]);

        return new JsonResponse(['data' => $orders]);
    }
}
