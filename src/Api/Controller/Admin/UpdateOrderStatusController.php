<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;

class UpdateOrderStatusController extends AbstractAdminController
{
    protected const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $o = Order::find($id);
        if (! $o) throw new RouteNotFoundException();

        $b = (array) $request->getParsedBody();
        if (isset($b['status']) && in_array($b['status'], self::STATUSES, true)) {
            $o->status = $b['status'];
            if ($b['status'] === 'Shipped' && ! $o->shipped_at)   $o->shipped_at = Carbon::now();
            if ($b['status'] === 'Delivered' && ! $o->delivered_at) $o->delivered_at = Carbon::now();
            if ($b['status'] === 'Cancelled' && ! $o->cancelled_at) $o->cancelled_at = Carbon::now();
        }
        if (isset($b['payment_status']) && in_array($b['payment_status'], ['pending', 'paid', 'failed', 'refunded'], true)) {
            $o->payment_status = $b['payment_status'];
            if ($b['payment_status'] === 'paid' && ! $o->paid_at) $o->paid_at = Carbon::now();
        }
        $o->save();
        return new JsonResponse(['data' => ['id' => $o->id, 'status' => $o->status, 'payment_status' => $o->payment_status]]);
    }
}
