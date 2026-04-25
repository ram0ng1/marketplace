<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Subscription;

/**
 * Admin endpoint para cancelar uma assinatura imediatamente (ou ao fim do período).
 * body: { mode: 'now' | 'end_of_period' }
 */
class CancelSubscriptionController extends AbstractAdminController
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $sub = Subscription::find($id);
        if (! $sub) throw new RouteNotFoundException();

        $mode = (string) (($request->getParsedBody() ?: [])['mode'] ?? 'now');

        if (! $sub->stripe_subscription_id) {
            // Já é local — apenas marca
            $sub->status = 'cancelled';
            $sub->ended_at = Carbon::now();
            $sub->save();
            return new JsonResponse(['data' => ['id' => $sub->id, 'status' => $sub->status]]);
        }

        try {
            $this->doCancel($sub, $mode);
            $sub->save();
        } catch (\Throwable $e) {
            // Stripe não acha a sub na key atual mas existe no outro modo
            // (cenário típico: admin migrou test→live e ainda tem subs antigas).
            // Tenta a key alternativa antes de desistir.
            if ($this->isMissingResource($e)) {
                $altKey = $this->stripe->alternateSecretKey();
                if ($altKey === '') {
                    $this->logger->warning('[marketplace] sub not in current Stripe mode and no alt key configured', [
                        'sub_id'              => $sub->id,
                        'stripe_subscription' => $sub->stripe_subscription_id,
                    ]);
                    return new JsonResponse([
                        'error'   => 'stripe_mode_mismatch',
                        'message' => $e->getMessage(),
                    ], 409);
                }
                try {
                    $this->doCancel($sub, $mode, $altKey);
                    $sub->save();
                    $this->logger->info('[marketplace] sub cancelled via alternate Stripe key', [
                        'sub_id'              => $sub->id,
                        'stripe_subscription' => $sub->stripe_subscription_id,
                    ]);
                } catch (\Throwable $e2) {
                    $this->logger->warning('[marketplace] cancel via alt key also failed: '.$e2->getMessage());
                    return new JsonResponse([
                        'error'   => 'stripe_failed',
                        'message' => $e2->getMessage(),
                    ], 500);
                }
            } else {
                $this->logger->warning('[marketplace] admin cancel subscription failed: '.$e->getMessage());
                return new JsonResponse(['error' => 'stripe_failed', 'message' => $e->getMessage()], 500);
            }
        }

        return new JsonResponse(['data' => [
            'id'                   => $sub->id,
            'status'               => $sub->status,
            'cancel_at_period_end' => $sub->cancel_at_period_end,
        ]]);
    }

    protected function doCancel(Subscription $sub, string $mode, ?string $key = null): void
    {
        if ($mode === 'end_of_period') {
            $stripeSub = $this->stripe->cancelSubscriptionAtPeriodEnd($sub->stripe_subscription_id, $key);
            $sub->cancel_at_period_end = true;
            $sub->status = $stripeSub->status ?? $sub->status;
        } else {
            $this->stripe->cancelSubscription($sub->stripe_subscription_id, $key);
            $sub->status = 'cancelled';
            $sub->ended_at = Carbon::now();
        }
    }

    /**
     * Detecta erros do Stripe que indicam recurso inexistente no modo atual.
     */
    protected function isMissingResource(\Throwable $e): bool
    {
        if ($e instanceof \Stripe\Exception\InvalidRequestException) {
            $code = $e->getStripeCode();
            if ($code === 'resource_missing') return true;
        }
        $msg = strtolower($e->getMessage());
        return str_contains($msg, 'no such subscription')
            || str_contains($msg, 'no such customer')
            || str_contains($msg, 'similar object exists in test mode')
            || str_contains($msg, 'similar object exists in live mode');
    }
}
