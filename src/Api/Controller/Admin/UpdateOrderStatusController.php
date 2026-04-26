<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;

class UpdateOrderStatusController extends AbstractAdminController
{
    protected const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];

    public function __construct(protected AssetClaimer $assets) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $o = Order::find($id);
        if (! $o) throw new RouteNotFoundException();

        $b = (array) $request->getParsedBody();
        $previousStatus = $o->status;
        $previousPayment = $o->payment_status;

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

        // Cancelado/refunded → libera assets reservados de volta pro pool.
        // Só dispara na TRANSIÇÃO (não em re-saves do mesmo status).
        $isNowTerminal = in_array($o->status, ['Cancelled', 'Refunded'], true)
                      || $o->payment_status === 'refunded';
        $wasTerminal = in_array($previousStatus, ['Cancelled', 'Refunded'], true)
                    || $previousPayment === 'refunded';
        if ($isNowTerminal && ! $wasTerminal) {
            $this->assets->releaseForOrder($o);
        }

        return new JsonResponse(['data' => ['id' => $o->id, 'status' => $o->status, 'payment_status' => $o->payment_status]]);
    }
}
