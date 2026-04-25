<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * POST /marketplace/admin/subscriptions/{id}/reactivate
 *
 * Versão admin do reativar (sem checagem de ownership). Reverte
 * cancel_at_period_end de uma sub vigente — útil pra atender pedido de
 * suporte de cliente que cancelou e mudou de ideia. Não cria sub do zero;
 * a sub precisa estar em status active/trialing/past_due e dentro do
 * current_period_end.
 */
class ReactivateSubscriptionController extends AbstractAdminController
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

        if (! $sub->cancel_at_period_end) {
            return new JsonResponse(['error' => 'not_cancelling'], 422);
        }
        if (! in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true)) {
            return new JsonResponse(['error' => 'expired'], 422);
        }

        if (! $sub->stripe_subscription_id) {
            // Sub manual (sem Stripe) — apenas limpa flag local.
            $sub->cancel_at_period_end = false;
            $sub->save();
        } else {
            try {
                $stripeSub = $this->stripe->reactivateSubscription($sub->stripe_subscription_id);
                $sub->cancel_at_period_end = false;
                $sub->status = $stripeSub->status ?? $sub->status;
                $sub->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] admin reactivate subscription failed: ' . $e->getMessage());
                return new JsonResponse(['error' => 'stripe_failed'], 500);
            }
        }

        return new JsonResponse(['data' => [
            'id'                   => $sub->id,
            'status'               => $sub->status,
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
        ]]);
    }
}
