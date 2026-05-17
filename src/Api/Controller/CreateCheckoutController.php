<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\ActivationField;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\Checkout\BillingValidator;
use Ramon\Marketplace\Service\Checkout\CheckoutGate;
use Ramon\Marketplace\Service\Checkout\CheckoutOrderBuilder;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\StripeCheckout;

class CreateCheckoutController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected StripeCheckout $stripe,
        protected SettingsRepositoryInterface $settings,
        protected CouponService $coupons,
        protected LoggerInterface $logger,
        protected CheckoutGate $gate,
        protected CheckoutOrderBuilder $builder,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = $this->cart->items($request);
        if ($items->isEmpty()) {
            return new JsonResponse(['error' => 'cart_empty'], 422);
        }

        if ($err = $this->gate->check($request, $items)) {
            $status = $err['http'] ?? 422;
            unset($err['http']);
            return new JsonResponse($err, $status);
        }

        $actor = $this->actorOf($request);

        $body    = (array) $request->getParsedBody();
        $billing = BillingValidator::sanitize((array) ($body['billing'] ?? []));

        if ($missing = BillingValidator::missingField($billing, $items)) {
            return new JsonResponse(['error' => 'missing_field', 'field' => $missing], 422);
        }

        $notes = $this->extractNotes($body);

        $activationValuesByField = $this->parseActivationValues($body);
        $checkoutFields = $this->loadCheckoutFields($items);
        if ($checkoutFields->isNotEmpty()) {
            foreach ($checkoutFields as $f) {
                $val = trim((string) ($activationValuesByField[$f->id] ?? ''));
                if ($f->required && $val === '') {
                    return new JsonResponse([
                        'error' => 'missing_activation_field',
                        'field' => $f->label,
                    ], 422);
                }
            }
        }

        $coupon = null;
        $discountAmount = 0.0;
        $couponCode = strtoupper(trim((string) ($body['coupon_code'] ?? '')));
        if ($couponCode !== '') {
            try {
                $coupon = $this->coupons->resolve($couponCode, ($actor && ! $actor->isGuest()) ? $actor : null);
            } catch (\DomainException $e) {
                return new JsonResponse(['error' => 'coupon_' . $e->getMessage()], 422);
            } catch (\Throwable $e) {
                $this->logger->error('[marketplace] coupon resolve failed: ' . $e->getMessage(), [
                    'code' => $couponCode,
                ]);
                return new JsonResponse(['error' => 'coupon_resolve_failed'], 500);
            }
            if (! $this->coupons->tryReserve($coupon)) {
                return new JsonResponse(['error' => 'coupon_expired_or_exhausted'], 422);
            }
            $rawTotals = $this->cart->totals($request);
            $discountAmount = $coupon->calculateDiscount((float) $rawTotals['subtotal']);
        }

        $totals = $this->cart->totalsWith($request, $discountAmount);

        $hasSubscription = $items->contains(fn ($i) => $i->product?->isSubscription());
        $hasOneTime      = $items->contains(fn ($i) => $i->product && ! $i->product->isSubscription() && ! $i->product->isFree());
        if ($hasSubscription && $hasOneTime) {
            return new JsonResponse(['error' => 'mixed_cart'], 422);
        }

        $allFree            = $items->every(fn($i) => $i->product && $i->product->isFree());
        $couponZeroedOneTime = $discountAmount > 0
                            && ((float) $totals['total']) <= 0
                            && ! $hasSubscription;
        $isFreeOrder = ($allFree && ((float) $totals['total']) <= 0) || $couponZeroedOneTime;

        if ($couponZeroedOneTime && (! $actor || $actor->isGuest())) {
            return new JsonResponse(['error' => 'login_required_for_coupon'], 422);
        }

        if ($hasSubscription) {
            if ($err = $this->guardSubscription($items, $actor)) {
                return new JsonResponse($err, 422);
            }
        }

        try {
            $order = $this->builder->build(
                $items,
                $billing,
                $notes,
                $totals,
                $coupon,
                $discountAmount,
                $checkoutFields,
                $activationValuesByField,
                $actor,
            );
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] checkout transaction failed: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            if ($coupon) $this->coupons->releaseReservation($coupon);
            return new JsonResponse(['error' => 'checkout_failed'], 500);
        }

        $hasPhysical = $items->contains(fn ($i) => $i->product && $i->product->isPhysical());

        if ($isFreeOrder) {
            return $this->finalizeFree($request, $order, $coupon, $hasPhysical);
        }

        if (! $this->stripe->isEnabled()) {
            return $this->finalizeOffline($request, $order);
        }

        return $this->finalizeStripe($request, $order, $coupon, (float) ($totals['stripe_fee'] ?? 0));
    }

    protected function finalizeFree(ServerRequestInterface $request, $order, $coupon, bool $hasPhysical): ResponseInterface
    {
        $order->payment_method = 'free';
        $order->payment_status = 'paid';
        $order->status = $hasPhysical ? 'Processing' : 'Delivered';
        $order->paid_at = Carbon::now();
        $order->save();
        if ($coupon) $this->coupons->recordRedemption($coupon, $order);
        $this->cart->clear($request);
        return new JsonResponse([
            'data' => [
                'order_id'  => $order->id,
                'reference' => $order->reference,
                'redirect'  => '/checkout/success/' . $order->id,
            ],
        ], 201);
    }

    protected function finalizeOffline(ServerRequestInterface $request, $order): ResponseInterface
    {
        $order->payment_method = 'offline';
        $order->save();
        $this->cart->clear($request);
        return new JsonResponse([
            'data' => [
                'order_id'  => $order->id,
                'reference' => $order->reference,
                'redirect'  => '/checkout/success/' . $order->id,
            ],
        ], 201);
    }

    protected function finalizeStripe(ServerRequestInterface $request, $order, $coupon, float $stripeFee): ResponseInterface
    {
        $stripeCouponId = null;
        if ($coupon) {
            try {
                $stripeCouponId = $this->coupons->ensureStripeCoupon($coupon);
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] coupon stripe sync failed: ' . $e->getMessage());
                return new JsonResponse(['error' => 'coupon_stripe_sync'], 500);
            }
        }

        try {
            $session = $this->stripe->createSession($order, $stripeCouponId, $stripeFee);
            $order->stripe_session_id = $session->id;
            $order->save();
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] stripe session create failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'stripe_failed'], 500);
        }

        $this->cart->clear($request);

        return new JsonResponse([
            'data' => [
                'order_id'   => $order->id,
                'reference'  => $order->reference,
                'session_id' => $session->id,
                'stripe_url' => $session->url,
            ],
        ], 201);
    }

    protected function guardSubscription($items, $actor): ?array
    {
        $autoCreate = (bool) $this->settings->get('marketplace.auto_create_user', '0');
        if ((! $actor || $actor->isGuest()) && ! $autoCreate) {
            return ['error' => 'login_required_for_subscription'];
        }
        foreach ($items as $it) {
            if (! $it->product || ! $it->product->isSubscription()) continue;
            $priceId = $it->product->stripePriceIdFor($it->selected_cycle);
            if (! $priceId) {
                return [
                    'error'   => 'missing_stripe_price',
                    'product' => $it->product->name,
                    'cycle'   => $it->selected_cycle ?? $it->product->billing_cycle,
                ];
            }
        }
        return null;
    }

    protected function extractNotes(array $body): string
    {
        $raw = mb_substr((string) ($body['notes'] ?? ''), 0, 2000);
        return preg_replace("/[\r\n]{3,}/u", "\n\n", $raw) ?? $raw;
    }

    protected function parseActivationValues(array $body): array
    {
        $raw = array_slice((array) ($body['activation_values'] ?? []), 0, 50);
        $out = [];
        foreach ($raw as $av) {
            $fid = (int) ($av['field_id'] ?? 0);
            if ($fid > 0) {
                $out[$fid] = mb_substr((string) ($av['value'] ?? ''), 0, 5000);
            }
        }
        return $out;
    }

    protected function loadCheckoutFields($items)
    {
        $serviceProductIds = $items
            ->filter(fn ($it) => $it->product?->type === 'service' && $it->product?->manual_activation)
            ->pluck('product.id')
            ->unique()
            ->values();

        return $serviceProductIds->isNotEmpty()
            ? ActivationField::whereIn('product_id', $serviceProductIds)
                ->where('prompt_at_checkout', true)
                ->get()
            : collect();
    }

    protected function actorOf(ServerRequestInterface $request)
    {
        try {
            return RequestUtil::getActor($request);
        } catch (\Throwable) {
            return null;
        }
    }
}
