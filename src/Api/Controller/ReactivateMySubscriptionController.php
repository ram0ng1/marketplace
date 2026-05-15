<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/my/subscriptions/{id}/reactivate
 *
 * Reverte um cancelamento agendado. A sub precisa estar com
 * `cancel_at_period_end = true` E ainda vigente (status active/trialing
 * /past_due). Se já passou o período, o usuário tem que assinar de novo
 * — daí cai no fluxo normal de Checkout.
 */
class ReactivateMySubscriptionController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $sub = Subscription::find($id);
        if (! $sub) throw new RouteNotFoundException();
        if ($sub->user_id !== $actor->id) throw new PermissionDeniedException();

        if (! $sub->cancel_at_period_end) {
            return new JsonResponse(['error' => 'not_cancelling'], 422);
        }
        if (! in_array($sub->status, [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES], true)) {
            return new JsonResponse(['error' => 'expired'], 422);
        }

        if (! $sub->stripe_subscription_id) {
            // Sem Stripe (sub manual) — só limpa flags localmente.
            $sub->cancel_at_period_end = false;
            $sub->save();
        } else {
            try {
                $stripeSub = $this->stripe->reactivateSubscription($sub->stripe_subscription_id);
                $sub->cancel_at_period_end = false;
                $sub->status = $stripeSub->status ?? $sub->status;
                $sub->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] reactivate subscription failed: '.$e->getMessage());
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
