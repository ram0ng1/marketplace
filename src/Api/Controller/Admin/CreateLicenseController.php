<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

/**
 * POST /marketplace/admin/licenses
 *
 * Cria uma licença manual (sem passar por Stripe). Útil para:
 *  - Licenças comp/promo/teste entregues a mão pelo admin
 *  - Migração de clientes de fora do Stripe
 *
 * Body:
 *   user_id    (int)       — usuário dono da licença (obrigatório)
 *   product_id (int)       — produto a licenciar (obrigatório)
 *   expires_at (?iso)      — null = vitalícia; data = validade (SP)
 *   note       (?string)   — observação interna do admin
 *
 * Sempre cria uma Subscription (mais flexível, aceita expiração). O status
 * fica 'active' e stripe_subscription_id = null — o sync pula essas no loop
 * com Stripe, mas o scheduler ainda aplica expiração por tempo.
 */
class CreateLicenseController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = (array) $request->getParsedBody();

        $userId    = (int) ($body['user_id']    ?? 0);
        $productId = (int) ($body['product_id'] ?? 0);
        $expiresIn = trim((string) ($body['expires_at'] ?? ''));
        $note      = trim((string) ($body['note']       ?? ''));

        $user = User::find($userId);
        if (! $user) {
            return new JsonResponse(['error' => 'user_not_found'], 422);
        }

        $product = Product::find($productId);
        if (! $product) {
            return new JsonResponse(['error' => 'product_not_found'], 422);
        }

        $expiresAt = null;
        if ($expiresIn !== '') {
            try {
                $expiresAt = Carbon::parse($expiresIn, Tz::ZONE)->setTimezone('UTC');
            } catch (\Throwable) {
                return new JsonResponse(['error' => 'invalid_expires_at'], 422);
            }
        }

        $now = Tz::now();

        $sub = new Subscription([
            'user_id'                => $user->id,
            'product_id'             => $product->id,
            'order_id'               => null,
            'stripe_subscription_id' => null,
            'stripe_customer_id'     => null,
            'stripe_price_id'        => null,
            'status'                 => 'active',
            'cancel_at_period_end'   => false,
            'current_period_start'   => $now,
            'current_period_end'     => $expiresAt,
            'started_at'             => $now,
            'ended_at'               => null,
            'last_error'             => $note !== '' ? 'manual:' . $note : 'manual',
            // Serviços (SaaS externo) não usam license_key — apenas
            // registram a assinatura para efeito de controle interno.
            'license_key'            => $product->type === 'service' ? null : Subscription::generateLicenseKey(),
            'license_revoked_at'     => null,
            'license_domain'         => null,
        ]);
        $sub->save();

        return new JsonResponse(['data' => [
            'scope'              => 'subscription',
            'id'                 => $sub->id,
            'user_id'            => $sub->user_id,
            'product_id'         => $sub->product_id,
            'license_key'        => $sub->license_key,
            'current_period_end' => Tz::iso($sub->current_period_end),
            'created_at'         => Tz::iso($sub->started_at),
            'manual'             => true,
        ]]);
    }
}
