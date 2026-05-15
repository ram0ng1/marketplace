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
 * body: { action: 'revoke' | 'reactivate' | 'unlock_domain' }
 *
 * - revoke:        marca `license_revoked_at = now()` e faz push imediato para
 *                  o Flarum do cliente — a extensão se desativa AGORA, sem
 *                  esperar polling nem cache.
 * - reactivate:    limpa `license_revoked_at`.
 * - unlock_domain: limpa `license_domain`. Próxima chamada de /license/check
 *                  vinda de qualquer servidor refixa o domínio. Use quando o
 *                  cliente está migrando de servidor e não quer revogar +
 *                  reinstalar.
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
            // Marca origem da revogação como manual: bloqueia o cliente de
            // desfazer via /licenses/.../regenerate. Revogações automáticas
            // (vencimento, falha de cobrança) NÃO setam essa flag.
            $model->revoked_by_admin = true;
            $model->save();
            $pushed = $this->notifier->notifyRevoked($model, 'revoked');
        } elseif ($action === 'reactivate') {
            $model->license_revoked_at = null;
            $model->revoked_by_admin = false;
            $model->save();
        } elseif ($action === 'unlock_domain') {
            $model->license_domain = null;
            $model->save();
        } else {
            return new JsonResponse(['error' => 'invalid_action'], 422);
        }

        return new JsonResponse(['data' => [
            'scope'           => $scope,
            'id'              => $model->id,
            'revoked'         => $model->license_revoked_at !== null,
            'license_domain'  => $model->license_domain,
            'pushed'          => $pushed,
        ]]);
    }
}
