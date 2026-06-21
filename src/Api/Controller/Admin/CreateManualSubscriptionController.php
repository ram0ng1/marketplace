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

        $validation = $this->validateInput($body);
        if ($validation instanceof ResponseInterface) {
            return $validation;
        }
        [$user, $product, $status] = $validation;

        [$startedAt, $periodEnd] = $this->resolveDates($body, $product);

        $existing = Subscription::where('user_id', $user->id)
            ->where('product_id', $product->id)
            ->whereIn('status', ['active', 'trialing', 'past_due'])
            ->first();
        if ($existing) {
            return new JsonResponse(['error' => 'already_active', 'subscription_id' => $existing->id], 409);
        }

        $stripeInfo = $this->maybeSyncStripe($body, $user, $product, $periodEnd, $status);
        if ($stripeInfo instanceof ResponseInterface) {
            return $stripeInfo;
        }
        $status = $stripeInfo['status'];

        $sub = $this->persistSubscription($user, $product, $status, $startedAt, $periodEnd, $body, $stripeInfo);
        $emailSent = $this->maybeSendWelcomeEmail($body, $sub);

        return new JsonResponse([
            'data' => [
                'id'                 => $sub->id,
                'user_id'            => $sub->user_id,
                'product_id'         => $sub->product_id,
                'status'             => $sub->status,
                'started_at'         => $sub->started_at?->toIso8601String(),
                'current_period_end' => $sub->current_period_end?->toIso8601String(),
                'license_key'        => $sub->license_key,
                'email_sent'         => $emailSent,
                'stripe_synced'      => $stripeInfo['stripe_sub_id'] !== null,
                'stripe_error'       => $stripeInfo['error'],
            ],
        ], 201);
    }

    /**
     * Valida o payload bruto e devolve `[User, Product, status]` em sucesso
     * OU um `JsonResponse` 422 com o código de erro pronto pra retornar.
     *
     * @return array{0: User, 1: Product, 2: string}|ResponseInterface
     */
    protected function validateInput(array $body): array|ResponseInterface
    {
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

        return [$user, $product, $status];
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    protected function resolveDates(array $body, Product $product): array
    {
        $startedAt = ! empty($body['started_at']) ? Carbon::parse($body['started_at']) : Carbon::now();
        $periodEnd = ! empty($body['current_period_end'])
            ? Carbon::parse($body['current_period_end'])
            : (clone $startedAt)->{$product->billing_cycle === 'yearly' ? 'addYear' : 'addMonth'}();
        return [$startedAt, $periodEnd];
    }

    /**
     * Tenta sincronizar com a Stripe se `sync_stripe!=false` E gateway
     * ativado. Pode pular o cobrança inicial via `charge_next_cycle_only`
     * (cria a sub em trial até `periodEnd`).
     *
     * @return array{stripe_sub_id: ?string, stripe_cus_id: ?string, status: string, error: ?string}|ResponseInterface
     */
    protected function maybeSyncStripe(array $body, User $user, Product $product, Carbon $periodEnd, string $status): array|ResponseInterface
    {
        $out = [
            'stripe_sub_id' => $body['stripe_subscription_id'] ?? null,
            'stripe_cus_id' => $body['stripe_customer_id']     ?? null,
            'status'        => $status,
            'error'         => null,
        ];

        $syncStripe      = ! array_key_exists('sync_stripe',            $body) || (bool) $body['sync_stripe'];
        $chargeNextCycle = ! array_key_exists('charge_next_cycle_only', $body) || (bool) $body['charge_next_cycle_only'];

        if (! $syncStripe || ! $this->stripe->isEnabled()) {
            return $out;
        }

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
                $out['stripe_sub_id'] = $remote['stripe_subscription_id'];
                $out['stripe_cus_id'] = $remote['stripe_customer_id'];
                if (in_array($remote['status'], ['trialing', 'active', 'incomplete'], true)) {
                    $out['status'] = $remote['status'];
                }
            }
        } catch (\Throwable $e) {
            $out['error'] = $e->getMessage();
        }

        return $out;
    }

    protected function persistSubscription(User $user, Product $product, string $status, Carbon $startedAt, Carbon $periodEnd, array $body, array $stripeInfo): Subscription
    {
        $sub = new Subscription([
            'user_id'                => $user->id,
            'product_id'             => $product->id,
            'order_id'               => null,
            'stripe_subscription_id' => $stripeInfo['stripe_sub_id'],
            'stripe_customer_id'     => $stripeInfo['stripe_cus_id'],
            'stripe_price_id'        => $product->stripe_price_id,
            'status'                 => $status,
            'cancel_at_period_end'   => (bool) ($body['cancel_at_period_end'] ?? false),
            'current_period_start'   => $startedAt,
            'current_period_end'     => $periodEnd,
            'started_at'             => $startedAt,
            'license_key'            => ($product->isDigital() && $product->package_name)
                ? Subscription::generateLicenseKey()
                : null,
        ]);
        $sub->save();
        return $sub;
    }

    protected function maybeSendWelcomeEmail(array $body, Subscription $sub): bool
    {
        $sendEmail = ! array_key_exists('send_email', $body) || (bool) $body['send_email'];
        if (! $sendEmail) return false;
        try {
            return (bool) $this->mailer->sendManualSubscriptionWelcome($sub);
        } catch (\Throwable) {
            return false;
        }
    }
}
