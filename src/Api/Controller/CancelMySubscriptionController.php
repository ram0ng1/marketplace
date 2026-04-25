<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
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
 * Usuário cancela a própria assinatura. Por padrão cancela ao final do
 * período atual (ele mantém acesso até lá). body: { immediate?: bool }
 */
class CancelMySubscriptionController implements RequestHandlerInterface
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

        $body = (array) $request->getParsedBody();
        $immediate = (bool) ($body['immediate'] ?? false);

        if (! $sub->stripe_subscription_id) {
            $sub->status = 'cancelled';
            $sub->ended_at = Carbon::now();
            $sub->save();
        } else {
            try {
                $this->doCancel($sub, $immediate);
                $sub->save();
            } catch (\Throwable $e) {
                if ($this->isMissingResource($e)) {
                    $altKey = $this->stripe->alternateSecretKey();
                    if ($altKey === '') {
                        $this->logger->warning('[marketplace] user sub not in current Stripe mode and no alt key configured', [
                            'sub_id'              => $sub->id,
                            'stripe_subscription' => $sub->stripe_subscription_id,
                        ]);
                        return new JsonResponse(['error' => 'stripe_mode_mismatch'], 409);
                    }
                    try {
                        $this->doCancel($sub, $immediate, $altKey);
                        $sub->save();
                    } catch (\Throwable $e2) {
                        $this->logger->warning('[marketplace] user cancel via alt key also failed: '.$e2->getMessage());
                        return new JsonResponse(['error' => 'stripe_failed'], 500);
                    }
                } else {
                    $this->logger->warning('[marketplace] user cancel subscription failed: '.$e->getMessage());
                    return new JsonResponse(['error' => 'stripe_failed'], 500);
                }
            }
        }

        return new JsonResponse(['data' => [
            'id'                   => $sub->id,
            'status'               => $sub->status,
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
        ]]);
    }

    protected function doCancel(Subscription $sub, bool $immediate, ?string $key = null): void
    {
        if ($immediate) {
            $this->stripe->cancelSubscription($sub->stripe_subscription_id, $key);
            $sub->status = 'cancelled';
            $sub->ended_at = Carbon::now();
        } else {
            $stripeSub = $this->stripe->cancelSubscriptionAtPeriodEnd($sub->stripe_subscription_id, $key);
            $sub->cancel_at_period_end = true;
            $sub->status = $stripeSub->status ?? $sub->status;
        }
    }

    protected function isMissingResource(\Throwable $e): bool
    {
        if ($e instanceof \Stripe\Exception\InvalidRequestException
            && $e->getStripeCode() === 'resource_missing') {
            return true;
        }
        $msg = strtolower($e->getMessage());
        return str_contains($msg, 'no such subscription')
            || str_contains($msg, 'no such customer')
            || str_contains($msg, 'similar object exists in test mode')
            || str_contains($msg, 'similar object exists in live mode');
    }
}
