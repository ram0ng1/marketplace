<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\StripeCheckout;

class CreateCheckoutController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected StripeCheckout $stripe,
        protected CurrencyFormatter $currency,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $items = $this->cart->items($request);
        if ($items->isEmpty()) {
            return new JsonResponse(['error' => 'cart_empty'], 422);
        }

        $body = (array) $request->getParsedBody();
        $billing = (array) ($body['billing'] ?? []);
        $notes = (string) ($body['notes'] ?? '');

        $required = ['full_name', 'email', 'address1', 'city', 'postcode', 'country'];
        $hasPhysical = $items->contains(fn($i) => $i->product && $i->product->isPhysical());
        if ($hasPhysical) {
            foreach ($required as $f) {
                if (empty($billing[$f])) {
                    return new JsonResponse(['error' => 'missing_field', 'field' => $f], 422);
                }
            }
        } elseif (empty($billing['email'])) {
            return new JsonResponse(['error' => 'missing_field', 'field' => 'email'], 422);
        }

        try {
            $actor = RequestUtil::getActor($request);
        } catch (\Throwable) {
            $actor = null;
        }

        $totals = $this->cart->totals($request);
        // Pedido "grátis": todos os itens são open-source ou preço zero, e o
        // total final (incluindo frete) é zero. Nesse caso não passa pelo Stripe.
        $allFree = $items->every(fn($i) => $i->product && $i->product->isFree());
        $isFreeOrder = $allFree && ((float) $totals['total']) <= 0;

        // Mixed cart guard: assinatura + one-time não podem coexistir numa
        // única Stripe Checkout Session.
        $hasSubscription = $items->contains(fn ($i) => $i->product?->isSubscription());
        $hasOneTime      = $items->contains(fn ($i) => $i->product && ! $i->product->isSubscription() && ! $i->product->isFree());
        if ($hasSubscription && $hasOneTime) {
            return new JsonResponse(['error' => 'mixed_cart'], 422);
        }
        if ($hasSubscription) {
            // Só aceitamos logado para assinatura (precisa user_id para vincular)
            if (! $actor || $actor->isGuest()) {
                return new JsonResponse(['error' => 'login_required_for_subscription'], 422);
            }
            // Todos os produtos precisam ter stripe_price_id
            foreach ($items as $it) {
                if ($it->product && $it->product->isSubscription() && ! $it->product->stripe_price_id) {
                    return new JsonResponse([
                        'error' => 'missing_stripe_price',
                        'product' => $it->product->name,
                    ], 422);
                }
            }
        }
        $order = Order::create([
            'user_id'        => ($actor && ! $actor->isGuest()) ? $actor->id : null,
            'reference'      => Order::generateReference(),
            'full_name'      => $billing['full_name'] ?? null,
            'email'          => $billing['email']     ?? ($actor->email ?? null),
            'phone'          => $billing['phone']     ?? null,
            'address1'       => $billing['address1']  ?? null,
            'address2'       => $billing['address2']  ?? null,
            'city'           => $billing['city']      ?? null,
            'postcode'       => $billing['postcode']  ?? null,
            'country'        => $billing['country']   ?? null,
            'notes'          => $notes,
            'currency'       => $this->currency->code(),
            'subtotal'       => $totals['subtotal'],
            'shipping_cost'  => $totals['shipping'],
            'total'          => $totals['total'],
            'payment_method' => 'stripe',
            'payment_status' => 'pending',
            'status'         => 'Pending',
        ]);

        foreach ($items as $it) {
            if (! $it->product) continue;
            OrderItem::create([
                'order_id'       => $order->id,
                'product_id'     => $it->product->id,
                'product_name'   => $it->product->name,
                'product_type'   => $it->product->type,
                'quantity'       => $it->quantity,
                'price'          => $it->product->price,
                'download_count' => 0,
                'download_limit' => $it->product->isDigital()
                    ? (int) ($it->product->digital?->download_limit ?? 5)
                    : 0,
                // Todo item digital com package_name ganha license_key automática
                // (one-time; assinaturas pegam key via Subscription na sync)
                'license_key'    => ($it->product->isDigital() && $it->product->package_name && ! $it->product->isSubscription())
                    ? OrderItem::generateLicenseKey()
                    : null,
            ]);
            if ($it->product->isPhysical()) {
                $it->product->decrement('stock', $it->quantity);
            }
        }

        // Pedido grátis (open source / total 0) → pula Stripe e marca como pago.
        if ($isFreeOrder) {
            $order->payment_method = 'free';
            $order->payment_status = 'paid';
            $order->status = $hasPhysical ? 'Processing' : 'Delivered';
            $order->paid_at = Carbon::now();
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

        // Stripe desabilitado → simula checkout offline (pending)
        if (! $this->stripe->isEnabled()) {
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

        try {
            $session = $this->stripe->createSession($order);
            $order->stripe_session_id = $session->id;
            $order->save();
        } catch (\Throwable $e) {
            return new JsonResponse(['error' => 'stripe_failed', 'message' => $e->getMessage()], 500);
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
}
