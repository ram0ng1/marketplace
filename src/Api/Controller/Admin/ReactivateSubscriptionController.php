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

/**
 * POST /marketplace/admin/subscriptions/{id}/reactivate
 *
 * Reativação tem dois modos, decididos pelo estado atual da sub:
 *
 *  A) **Resume** — a sub está vigente (active/trialing/past_due) com
 *     `cancel_at_period_end=true`. Apenas reverte o flag no Stripe e local.
 *     Operação leve, sem cobrança imediata.
 *
 *  B) **Resurrect** — a sub está em estado terminal (cancelled / canceled
 *     / incomplete_expired / unpaid). Stripe NÃO permite des-cancelar uma
 *     sub canceled — temos que criar UMA NOVA Subscription pro mesmo
 *     customer+price e atualizar o registro local. Aceita `body.trial_end`
 *     (timestamp UNIX) pra dar período de graça antes da primeira cobrança;
 *     sem ele, Stripe cobra na hora se houver cartão (ou marca incomplete).
 *
 * O modo é detectado pelo backend; o admin só confirma na UI. Body opcional:
 *   { "trial_end": 1738876800 }   // só usado no modo B (resurrect)
 */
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

        // ── Modo A: resume (sub ainda vigente, só desfaz flag) ─────────
        if ($stillActive && $sub->cancel_at_period_end) {
            return $this->resume($sub);
        }

        // ── Modo B: resurrect (sub terminal — recriar no Stripe) ───────
        $terminal = in_array($sub->status, ['cancelled', 'canceled', 'incomplete_expired', 'unpaid'], true)
                    || (! $stillActive && $sub->ended_at);
        if ($terminal) {
            return $this->resurrect($request, $sub);
        }

        // Sub ativa SEM cancelamento agendado — não há nada pra reativar.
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

    /** Modo B — sub cancelada/expirada. Cria sub NOVA no Stripe pra ressuscitar. */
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

        // Atualiza o registro local com a nova sub Stripe. Mantemos o mesmo
        // ID local + license_key (se ainda existir) — clientes que tinham a
        // chave instalada mantêm continuidade. Se a chave foi revogada, o
        // admin precisa regenerar manualmente em outra etapa.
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
        // Garante que tem license_key — se a antiga foi revogada, gera nova
        // (o cliente vai precisar reinstalar pra pegar a chave atualizada).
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
