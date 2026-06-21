<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class ActivityFeedController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $recent = Order::with('user')
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn($o) => [
                'id'         => $o->id,
                'reference'  => $o->reference,
                'status'     => $o->status,
                'payment'    => $o->payment_status,
                'total'      => (float) $o->total,
                'currency'   => $o->currency,
                'customer'   => $o->user?->username ?? $o->full_name,
                'created_at' => $o->created_at?->toIso8601String(),
            ]);
        return new JsonResponse(['data' => $recent]);
    }
}
