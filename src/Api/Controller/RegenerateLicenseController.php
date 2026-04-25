<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * POST /api/marketplace/licenses/{scope}/{id}/regenerate
 *   scope ∈ {subscription, one_time}
 *
 * Gera uma nova license_key para o comprador quando o admin revogou a chave
 * anterior (ex.: vazamento) mas o plano/compra ainda é válido. O marketplace
 * rotaciona a chave, limpa o `license_revoked_at` e o `license_domain`
 * (para o domínio voltar a ser registrado no próximo check).
 *
 * Elegibilidade:
 *   - Subscription: estado em {active, trialing, past_due}
 *   - OrderItem:    order.payment_status == 'paid'
 */
class RegenerateLicenseController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $scope = (string) ($request->getQueryParams()['scope'] ?? '');
        $id    = (int)    ($request->getQueryParams()['id']    ?? 0);

        return match ($scope) {
            'subscription' => $this->regenerateSubscription($actor, $id),
            'one_time'     => $this->regenerateOrderItem($actor, $id),
            default        => throw new RouteNotFoundException(),
        };
    }

    protected function regenerateSubscription($actor, int $id): JsonResponse
    {
        $sub = Subscription::with('product')->find($id);
        if (! $sub) throw new RouteNotFoundException();
        if ($sub->user_id !== $actor->id) throw new PermissionDeniedException();

        if (! $sub->hasAccess()) {
            return new JsonResponse([
                'error'  => 'plan_inactive',
                'status' => $sub->status,
            ], 422);
        }

        // Serviço (SaaS externo) não tem license_key para regenerar.
        if ($sub->product?->type === 'service') {
            return new JsonResponse(['error' => 'service_has_no_license'], 422);
        }

        $sub->license_key        = Subscription::generateLicenseKey();
        $sub->license_revoked_at = null;
        $sub->license_domain     = null;
        $sub->last_checked_at    = null;
        $sub->save();

        return new JsonResponse(['data' => [
            'scope'       => 'subscription',
            'id'          => $sub->id,
            'license_key' => $sub->license_key,
        ]]);
    }

    protected function regenerateOrderItem($actor, int $id): JsonResponse
    {
        $item = OrderItem::with('order', 'product')->find($id);
        if (! $item) throw new RouteNotFoundException();
        if ($item->order?->user_id !== $actor->id) throw new PermissionDeniedException();

        if ($item->order?->payment_status !== 'paid') {
            return new JsonResponse([
                'error'  => 'order_not_paid',
                'status' => $item->order?->payment_status,
            ], 422);
        }

        $item->license_key        = OrderItem::generateLicenseKey();
        $item->license_revoked_at = null;
        $item->license_domain     = null;
        $item->last_checked_at    = null;
        $item->save();

        return new JsonResponse(['data' => [
            'scope'       => 'one_time',
            'id'          => $item->id,
            'license_key' => $item->license_key,
        ]]);
    }
}
