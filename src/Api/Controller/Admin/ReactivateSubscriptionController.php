<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

class ReactivateSubscriptionController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $sub = Subscription::with('product')->find($id);
        if (! $sub) throw new RouteNotFoundException();

        $stillActive = in_array($sub->status, [
            ...Subscription::ACTIVE_STATUSES,
            ...Subscription::GRACE_STATUSES,
        ], true);

        if ($stillActive && $sub->cancel_at_period_end) {
            return $this->resume($sub);
        }

        $terminal = in_array($sub->status, ['cancelled', 'canceled', 'incomplete_expired', 'unpaid'], true)
                    || (! $stillActive && $sub->ended_at);
        if ($terminal) {
            return $this->resurrect($request, $sub);
        }

        return new JsonResponse(['error' => 'not_cancelling'], 422);
    }

    /** Modo A — sub vigente com cancel_at_period_end=true. */
    protected function resume(Subscription $sub): JsonResponse
    {
        if (! $sub->stripe_subscription_id) {
            $sub->cancel_at_period_end = false;
            $sub->save();
        } else {
            try {
                $stripeSub = $this->stripe->reactivateSubscription($sub->stripe_subscription_id);
                $sub->cancel_at_period_end = false;
                $sub->status = $stripeSub->status ?? $sub->status;
                $sub->save();
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] admin resume subscription failed: ' . $e->getMessage());
                return new JsonResponse(['error' => 'stripe_failed'], 500);
            }
        }

        return new JsonResponse(['data' => [
            'mode'                 => 'resumed',
            'id'                   => $sub->id,
            'status'               => $sub->status,
            'cancel_at_period_end' => (bool) $sub->cancel_at_period_end,
        ]]);
    }

    protected function resurrect(ServerRequestInterface $request, Subscription $sub): JsonResponse
    {
        $product = $sub->product instanceof Product ? $sub->product : null;
        if (! $product) {
            return new JsonResponse(['error' => 'product_missing'], 422);
        }
        if (! $product->isSubscription()) {
            return new JsonResponse(['error' => 'product_not_subscription'], 422);
        }
        $user = User::find($sub->user_id);
        if (! $user) {
            return new JsonResponse(['error' => 'user_not_found'], 422);
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $trialEnd = isset($body['trial_end']) && (int) $body['trial_end'] > time()
            ? (int) $body['trial_end']
            : null;

        try {
            $created = $this->stripe->createMigrationSubscription($user, $product, $trialEnd);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] admin resurrect subscription failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'stripe_failed'], 500);
        }
        if (! $created) {
            return new JsonResponse(['error' => 'stripe_failed'], 500);
        }

        $sub->stripe_subscription_id = $created['stripe_subscription_id'];
        $sub->stripe_customer_id     = $created['stripe_customer_id'];
        $sub->status                 = $created['status'] ?? 'trialing';
        $sub->cancel_at_period_end   = false;
        $sub->ended_at               = null;
        $sub->license_revoked_at     = null;
        if ($created['current_period_end']) {
            $sub->current_period_end = Carbon::createFromTimestamp($created['current_period_end']);
        }
        $sub->started_at = $sub->started_at ?: Carbon::now();
        if (! $sub->license_key && $product->type !== 'service') {
            $sub->license_key = Subscription::generateLicenseKey();
        }
        $sub->save();

        $this->logger->info('[marketplace] subscription resurrected by admin', [
            'subscription_id' => $sub->id,
            'user_id'         => $sub->user_id,
            'product_id'      => $sub->product_id,
            'new_stripe_sub'  => $sub->stripe_subscription_id,
        ]);

        return new JsonResponse(['data' => [
            'mode'                   => 'resurrected',
            'id'                     => $sub->id,
            'status'                 => $sub->status,
            'cancel_at_period_end'   => false,
            'stripe_subscription_id' => $sub->stripe_subscription_id,
            'license_key'            => $sub->license_key,
        ]]);
    }
}
