<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

class UpdateOrderStatusController extends AbstractAdminController
{
    protected const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];

    public function __construct(
        protected AssetClaimer $assets,
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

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

            // Cancela Subscriptions associadas (locais E no Stripe). Sem
            // isso, o Order fica Cancelled mas a sub continua "active" em
            // /my/subscriptions e em /admin → Subscriptions, e o Stripe
            // continua cobrando o cliente. Cobre os dois caminhos: locais
            // (sem stripe_subscription_id) → marca cancelled direto;
            // Stripe → tenta cancelar via API, fallback marca local mesmo
            // que a chamada falhe (admin já decidiu encerrar o pedido).
            $now = Carbon::now();
            foreach (Subscription::where('order_id', $o->id)->get() as $sub) {
                if (in_array($sub->status, ['cancelled', 'incomplete_expired'], true)) continue;

                if ($sub->stripe_subscription_id) {
                    try {
                        $this->stripe->cancelSubscription($sub->stripe_subscription_id);
                    } catch (\Throwable $e) {
                        $this->logger->warning('[marketplace] cancel stripe sub via order status failed: '.$e->getMessage(), [
                            'order_id' => $o->id,
                            'sub_id'   => $sub->id,
                        ]);
                    }
                }
                $sub->status = 'cancelled';
                $sub->cancel_at_period_end = false;
                $sub->ended_at = $now;
                $sub->save();
            }
        }

        return new JsonResponse(['data' => ['id' => $o->id, 'status' => $o->status, 'payment_status' => $o->payment_status]]);
    }
}
