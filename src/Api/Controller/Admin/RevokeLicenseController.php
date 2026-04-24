<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * PATCH /marketplace/admin/licenses/{scope}/{id}
 * scope = 'subscription' | 'one_time'
 * body: { action: 'revoke' | 'reactivate' }
 *
 * Revogar marca `license_revoked_at = now()` — próxima checagem da extensão
 * retorna valid:false, cache do cliente atualiza em 24h (ou admin pode pedir
 * ao cliente para deletar storage/cache/*-license.json para cortar na hora).
 */
class RevokeLicenseController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $scope = (string) ($request->getQueryParams()['scope'] ?? '');
        $id    = (int)    ($request->getQueryParams()['id'] ?? 0);
        $body  = (array)  $request->getParsedBody();
        $action = (string) ($body['action'] ?? 'revoke');

        $model = match ($scope) {
            'subscription' => Subscription::find($id),
            'one_time'     => OrderItem::find($id),
            default        => null,
        };
        if (! $model) throw new RouteNotFoundException();

        if ($action === 'revoke') {
            $model->license_revoked_at = Carbon::now();
        } elseif ($action === 'reactivate') {
            $model->license_revoked_at = null;
        } else {
            return new JsonResponse(['error' => 'invalid_action'], 422);
        }
        $model->save();

        return new JsonResponse(['data' => [
            'scope'   => $scope,
            'id'      => $model->id,
            'revoked' => $model->license_revoked_at !== null,
        ]]);
    }
}
