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
                if ($immediate) {
                    $this->stripe->cancelSubscription($sub->stripe_subscription_id);
                    $sub->status = 'cancelled';
                    $sub->ended_at = Carbon::now();
                } else {
                    $stripeSub = $this->stripe->cancelSubscriptionAtPeriodEnd($sub->stripe_subscription_id);
                    $sub->cancel_at_period_end = true;
                    $sub->status = $stripeSub->status ?? $sub->status;
                }
                $sub->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] user cancel subscription failed: '.$e->getMessage());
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
