<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Cria uma Subscription manualmente para um usuário existente. Pensado
 * para migração de clientes legados (já têm assinatura rodando em outro
 * sistema) — sem passar pelo Stripe Checkout.
 *
 * Não cria registro remoto no Stripe. Se você quiser cobranças via
 * Stripe a partir daqui, faça depois pelo dashboard ou aceite que estes
 * clientes ficam "off-Stripe" e sejam renovados manualmente.
 */
class CreateManualSubscriptionController extends AbstractAdminController
{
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

        // Status padrão "active". Admin pode forçar outro (canceled, trialing).
        $status = (string) ($body['status'] ?? 'active');
        if (! in_array($status, ['active', 'trialing', 'past_due', 'canceled'], true)) {
            return new JsonResponse(['error' => 'invalid_status'], 422);
        }

        $startedAt = ! empty($body['started_at'])
            ? Carbon::parse($body['started_at'])
            : Carbon::now();

        // Se admin não forneceu period_end, calculamos com base no cycle:
        // mensal = +1 mês, anual = +1 ano.
        $periodEnd = ! empty($body['current_period_end'])
            ? Carbon::parse($body['current_period_end'])
            : (clone $startedAt)->{$product->billing_cycle === 'yearly' ? 'addYear' : 'addMonth'}();

        // Idempotência: se já existe sub ativa pra esse user+product, evita
        // duplicação. Admin pode reativar via PATCH se precisar.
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

        $sub = new Subscription([
            'user_id'              => $userId,
            'product_id'           => $productId,
            'order_id'             => null,  // sem pedido — registrado manual
            'stripe_subscription_id' => $body['stripe_subscription_id'] ?? null,
            'stripe_customer_id'   => $body['stripe_customer_id'] ?? null,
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

        return new JsonResponse([
            'data' => [
                'id'           => $sub->id,
                'user_id'      => $sub->user_id,
                'product_id'   => $sub->product_id,
                'status'       => $sub->status,
                'started_at'   => $sub->started_at?->toIso8601String(),
                'current_period_end' => $sub->current_period_end?->toIso8601String(),
                'license_key'  => $sub->license_key,
            ],
        ], 201);
    }
}
