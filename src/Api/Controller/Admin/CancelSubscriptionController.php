<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * Admin endpoint para cancelar uma assinatura imediatamente (ou ao fim do período).
 * body: { mode: 'now' | 'end_of_period' }
 */
class CancelSubscriptionController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $sub = Subscription::find($id);
        if (! $sub) throw new RouteNotFoundException();

        $mode = (string) (($request->getParsedBody() ?: [])['mode'] ?? 'now');

        if (! $sub->stripe_subscription_id) {
            // Já é local — apenas marca
            $sub->status = 'cancelled';
            $sub->ended_at = Carbon::now();
            $sub->save();
            return new JsonResponse(['data' => ['id' => $sub->id, 'status' => $sub->status]]);
        }

        try {
            if ($mode === 'end_of_period') {
                $stripeSub = $this->stripe->cancelSubscriptionAtPeriodEnd($sub->stripe_subscription_id);
                $sub->cancel_at_period_end = true;
                $sub->status = $stripeSub->status ?? $sub->status;
            } else {
                $this->stripe->cancelSubscription($sub->stripe_subscription_id);
                $sub->status = 'cancelled';
                $sub->ended_at = Carbon::now();
            }
            $sub->save();
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] admin cancel subscription failed: '.$e->getMessage());
            return new JsonResponse(['error' => 'stripe_failed', 'message' => $e->getMessage()], 500);
        }

        return new JsonResponse(['data' => [
            'id'                   => $sub->id,
            'status'               => $sub->status,
            'cancel_at_period_end' => $sub->cancel_at_period_end,
        ]]);
    }
}
