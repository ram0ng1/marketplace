<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\Checkout\CheckoutGate;
use Ramon\Marketplace\Service\Checkout\CheckoutOrderBuilder;
use Ramon\Marketplace\Service\Checkout\CheckoutPreparation;
use Ramon\Marketplace\Service\Checkout\CheckoutPreparer;
use Ramon\Marketplace\Service\Checkout\CheckoutValidationException;
use Ramon\Marketplace\Service\CouponService;
use Ramon\Marketplace\Service\GiftCardService;
use Ramon\Marketplace\Service\StripeCheckout;

class CreateCheckoutController implements RequestHandlerInterface
{
    public function __construct(
        protected CartManager $cart,
        protected StripeCheckout $stripe,
        protected CouponService $coupons,
        protected GiftCardService $giftCards,
        protected LoggerInterface $logger,
        protected CheckoutGate $gate,
        protected CheckoutPreparer $preparer,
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

        try {
            $prep = $this->preparer->prepare($request, $items);
        } catch (CheckoutValidationException $e) {
            return new JsonResponse($e->payload(), $e->status());
        }

        try {
            $order = $this->builder->build(
                $items,
                $prep->billing,
                $prep->notes,
                $prep->totals,
                $prep->coupon,
                $prep->discountAmount,
                $prep->giftCardCode,
                $prep->giftApplied,
                $prep->checkoutFields,
                $prep->activationValuesByField,
                $prep->actor,
                $prep->ageConfirmedAt,
                $prep->ageConfirmedIp,
            );
        } catch (CheckoutValidationException $e) {
            // Estoque físico esgotado entre o add-to-cart e o checkout: a
            // transação do builder já fez rollback; só liberamos o cupom e
            // devolvemos o erro tipado (409) em vez de um 500 genérico.
            if ($prep->coupon) $this->coupons->releaseReservation($prep->coupon);
            return new JsonResponse($e->payload(), $e->status());
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] checkout transaction failed: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            if ($prep->coupon) $this->coupons->releaseReservation($prep->coupon);
            return new JsonResponse(['error' => 'checkout_failed'], 500);
        }

        if ($prep->isFreeOrder) {
            return $this->finalizeFree($request, $order, $prep);
        }
        if (! $this->stripe->isEnabled()) {
            return $this->finalizeOffline($request, $order);
        }
        return $this->finalizeStripe($request, $order, $prep);
    }

    protected function finalizeFree(ServerRequestInterface $request, Order $order, CheckoutPreparation $prep): ResponseInterface
    {
        $order->payment_method = 'free';
        $order->payment_status = 'paid';
        $order->status = $prep->hasPhysical ? 'Processing' : 'Delivered';
        $order->paid_at = Carbon::now();
        $order->save();
        if ($prep->coupon) {
            $this->coupons->recordRedemption($prep->coupon, $order);
        }
        if ($prep->giftApplied > 0) {
            $this->giftCards->redeem($order);
        }
        $this->cart->clear($request);
        return new JsonResponse([
            'data' => [
                'order_id'  => $order->id,
                'reference' => $order->reference,
                'redirect'  => '/checkout/success/' . $order->id,
            ],
        ], 201);
    }

    protected function finalizeOffline(ServerRequestInterface $request, Order $order): ResponseInterface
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

    protected function finalizeStripe(ServerRequestInterface $request, Order $order, CheckoutPreparation $prep): ResponseInterface
    {
        $stripeCouponId = null;
        try {
            if ($prep->giftApplied > 0) {
                // Stripe aceita um único coupon por sessão: quando há gift card,
                // combinamos desconto do cupom + valor do gift num só amount_off
                // fixo. O split (SellerSettlement) só absorve o desconto do cupom;
                // o gift é float pré-pago da plataforma.
                $stripeCouponId = $this->coupons->ensureFixedAmountCoupon($prep->discountAmount + $prep->giftApplied);
            } elseif ($prep->coupon) {
                // Sempre amount_off fixo igual ao desconto calculado server-side.
                // Um percent_off do Stripe incidiria sobre TODAS as linhas da
                // sessão (frete e taxa de processamento inclusos) e sobre itens
                // fora do escopo do cupom, cobrando menos do que o total do
                // pedido. O desconto do marketplace incide só nos itens; a taxa
                // já foi recalculada sobre o líquido em totalsWith().
                $stripeCouponId = $this->coupons->ensureFixedAmountCoupon($prep->discountAmount);
            }
        } catch (\Throwable $e) {
            // Sem sessão Stripe criada, o `checkout.session.expired` nunca chega
            // para liberar a reserva — soltamos aqui, senão um slot de cupom com
            // max_redemptions fica preso para sempre a cada falha transitória.
            if ($prep->coupon) $this->coupons->releaseReservation($prep->coupon);
            $this->logger->warning('[marketplace] coupon stripe sync failed: ' . $e->getMessage());
            return new JsonResponse(['error' => 'coupon_stripe_sync'], 500);
        }

        try {
            $session = $this->stripe->createSession($order, $stripeCouponId, (float) ($prep->totals['stripe_fee'] ?? 0));
            $order->stripe_session_id = $session->id;
            $order->save();
        } catch (\Throwable $e) {
            if ($prep->coupon) $this->coupons->releaseReservation($prep->coupon);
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
}
