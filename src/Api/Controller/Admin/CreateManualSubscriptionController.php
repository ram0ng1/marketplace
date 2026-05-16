<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

class CreateManualSubscriptionController extends AbstractAdminController
{
    public function __construct(
        protected MarketplaceMailer $mailer,
        protected StripeCheckout $stripe,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = $request->getParsedBody() ?? [];

        $userId    = (int) ($body['user_id'] ?? 0);
        $productId = (int) ($body['product_id'] ?? 0);

        if ($userId <= 0 || $productId <= 0) {
            return new JsonResponse(['error' => 'missing_user_or_product'], 422);
        }

        $user = User::find($userId);
        if (! $user) return new JsonResponse(['error' => 'user_not_found'], 422);

        $product = Product::find($productId);
        if (! $product) return new JsonResponse(['error' => 'product_not_found'], 422);

        if (! $product->isSubscription()) {
            return new JsonResponse(['error' => 'product_not_subscription'], 422);
        }

        $status = (string) ($body['status'] ?? 'active');
        if (! in_array($status, ['active', 'trialing', 'past_due', 'canceled'], true)) {
            return new JsonResponse(['error' => 'invalid_status'], 422);
        }

        $startedAt = ! empty($body['started_at'])
            ? Carbon::parse($body['started_at'])
            : Carbon::now();

        $periodEnd = ! empty($body['current_period_end'])
            ? Carbon::parse($body['current_period_end'])
            : (clone $startedAt)->{$product->billing_cycle === 'yearly' ? 'addYear' : 'addMonth'}();

        $existing = Subscription::where('user_id', $userId)
            ->where('product_id', $productId)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->first();
        if ($existing) {
            return new JsonResponse([
                'error' => 'already_active',
                'subscription_id' => $existing->id,
            ], 409);
        }

        $syncStripe       = ! array_key_exists('sync_stripe',           $body) || (bool) $body['sync_stripe'];
        $chargeNextCycle  = ! array_key_exists('charge_next_cycle_only', $body) || (bool) $body['charge_next_cycle_only'];

        $stripeSubId = $body['stripe_subscription_id'] ?? null;
        $stripeCusId = $body['stripe_customer_id']     ?? null;
        $stripeError = null;
        $stripeStatus = null;

        if ($syncStripe && $this->stripe->isEnabled()) {
            if (! $product->stripe_price_id) {
                return new JsonResponse([
                    'error'   => 'missing_stripe_price',
                    'message' => 'Configure stripe_price_id no produto antes de criar via Stripe',
                ], 422);
            }

            try {
                $trialEnd = $chargeNextCycle ? $periodEnd->getTimestamp() : null;
                $remote = $this->stripe->createMigrationSubscription($user, $product, $trialEnd);
                if ($remote) {
                    $stripeSubId  = $remote['stripe_subscription_id'];
                    $stripeCusId  = $remote['stripe_customer_id'];
                    $stripeStatus = $remote['status'];
                    if (in_array($stripeStatus, ['trialing', 'active', 'incomplete'], true)) {
                        $status = $stripeStatus;
                    }
                }
            } catch (\Throwable $e) {
                $stripeError = $e->getMessage();
            }
        }

        $sub = new Subscription([
            'user_id'              => $userId,
            'product_id'           => $productId,
            'order_id'             => null,
            'stripe_subscription_id' => $stripeSubId,
            'stripe_customer_id'   => $stripeCusId,
            'stripe_price_id'      => $product->stripe_price_id,
            'status'               => $status,
            'cancel_at_period_end' => (bool) ($body['cancel_at_period_end'] ?? false),
            'current_period_start' => $startedAt,
            'current_period_end'   => $periodEnd,
            'started_at'           => $startedAt,
            'license_key'          => ($product->isDigital() && $product->package_name)
                ? Subscription::generateLicenseKey()
                : null,
        ]);
        $sub->save();

        $emailSent = false;
        $sendEmail = ! array_key_exists('send_email', $body) || (bool) $body['send_email'];
        if ($sendEmail) {
            try {
                $emailSent = $this->mailer->sendManualSubscriptionWelcome($sub);
            } catch (\Throwable) {
            }
        }

        return new JsonResponse([
            'data' => [
                'id'           => $sub->id,
                'user_id'      => $sub->user_id,
                'product_id'   => $sub->product_id,
                'status'       => $sub->status,
                'started_at'   => $sub->started_at?->toIso8601String(),
                'current_period_end' => $sub->current_period_end?->toIso8601String(),
                'license_key'  => $sub->license_key,
                'email_sent'   => $emailSent,
                'stripe_synced' => $stripeSubId !== null,
                'stripe_error'  => $stripeError,
            ],
        ], 201);
    }
}
