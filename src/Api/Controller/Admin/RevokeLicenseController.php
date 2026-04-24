<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Subscription;

/**
 * PATCH /marketplace/admin/licenses/{scope}/{id}
 * scope = 'subscription' | 'one_time'
 * body: { action: 'revoke' | 'reactivate' }
 *
 * Revogar marca `license_revoked_at = now()` e faz push imediato para o
 * Flarum do cliente (/api/{short}/license/revoke) — a extensão se desativa
 * AGORA, sem esperar polling nem cache.
 */
class RevokeLicenseController extends AbstractAdminController
{
    public function __construct(protected LicenseNotifier $notifier) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $scope = (string) ($request->getQueryParams()['scope'] ?? '');
        $id    = (int)    ($request->getQueryParams()['id'] ?? 0);
        $body  = (array)  $request->getParsedBody();
        $action = (string) ($body['action'] ?? 'revoke');

        $model = match ($scope) {
            'subscription' => Subscription::with('product')->find($id),
            'one_time'     => OrderItem::with('product')->find($id),
            default        => null,
        };
        if (! $model) throw new RouteNotFoundException();

        $pushed = null;
        if ($action === 'revoke') {
            $model->license_revoked_at = Carbon::now();
            $model->save();
            $pushed = $this->notifier->notifyRevoked($model, 'revoked');
        } elseif ($action === 'reactivate') {
            $model->license_revoked_at = null;
            $model->save();
        } else {
            return new JsonResponse(['error' => 'invalid_action'], 422);
        }

        return new JsonResponse(['data' => [
            'scope'   => $scope,
            'id'      => $model->id,
            'revoked' => $model->license_revoked_at !== null,
            'pushed'  => $pushed,
        ]]);
    }
}
