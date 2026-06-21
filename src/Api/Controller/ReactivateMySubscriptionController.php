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
            $sub->cancel_at_period_end = false;
            $sub->save();
        } else {
            try {
                $stripeSub = $this->stripe->reactivateSubscription($sub->stripe_subscription_id);
                $remoteStatus = (string) ($stripeSub->status ?? '');
                $validStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];

                if (! in_array($remoteStatus, $validStatuses, true)) {
                    $this->logger->warning('[marketplace] reactivate: stripe returned non-reactivatable status', [
                        'subscription_id' => $sub->id,
                        'stripe_status'   => $remoteStatus,
                    ]);
                    return new JsonResponse([
                        'error'  => 'stripe_state_invalid',
                        'status' => $remoteStatus,
                    ], 409);
                }

                $sub->cancel_at_period_end = false;
                $sub->status = $remoteStatus;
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
