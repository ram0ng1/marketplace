<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Subscription;

/**
 * Endpoint de leitura por `{scope}/{id}` simétrico ao PATCH de revoke
 * (`/admin/licenses/{scope}/{id}`). Antes só existia `by-key/{key}` — o
 * `POST /admin/licenses` devolvia `id + scope` mas qualquer caller que
 * compunha `GET /admin/licenses/{id}` batia em 404.
 */
class ShowLicenseByScopeController extends AbstractAdminController
{
    public function __construct(
        protected Tz $tz,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $scope = (string) ($params['scope'] ?? '');
        $id = (int) ($params['id'] ?? 0);

        if ($id <= 0 || ! in_array($scope, ['subscription', 'order_item'], true)) {
            throw new RouteNotFoundException();
        }

        if ($scope === 'subscription') {
            $row = Subscription::with('product', 'user')->find($id);
        } else {
            $row = OrderItem::with('product', 'order.user')->find($id);
        }
        if (! $row) {
            throw new RouteNotFoundException();
        }

        $user = $scope === 'subscription' ? $row->user : $row->order?->user;
        $product = $row->product;

        return new JsonResponse(['data' => [
            'scope'              => $scope,
            'id'                 => $row->id,
            'user_id'            => $user?->id,
            'username'           => $user?->username,
            'product_id'         => $product?->id,
            'product_name'       => $product?->name,
            'license_key'        => $row->license_key,
            'license_revoked_at' => $this->tz->iso($row->license_revoked_at ?? null),
            'license_domain'     => $row->license_domain ?? null,
            'status'             => $scope === 'subscription' ? $row->status : null,
            'current_period_end' => $scope === 'subscription' ? $this->tz->iso($row->current_period_end) : null,
            'created_at'         => $this->tz->iso($scope === 'subscription' ? $row->started_at : $row->created_at),
        ]]);
    }
}
