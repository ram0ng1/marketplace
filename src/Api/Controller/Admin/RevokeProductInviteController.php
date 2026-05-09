<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\ProductInvite;

/**
 * DELETE /marketplace/admin/products/{id}/invites/{iid}
 *
 * Soft revoke: marca revoked_at. Token deixa de funcionar imediatamente
 * mas o registro fica pra audit (orders já criadas a partir dele
 * seguem rastreáveis via Order.invite_id).
 */
class RevokeProductInviteController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['id']  ?? 0);
        $inviteId  = (int) ($request->getQueryParams()['iid'] ?? 0);

        $invite = ProductInvite::where('product_id', $productId)
            ->where('id', $inviteId)
            ->first();

        if (! $invite) throw new RouteNotFoundException();

        if (! $invite->revoked_at) {
            $invite->revoked_at = Carbon::now();
            $invite->save();
        }

        return new JsonResponse(['data' => ['id' => $invite->id, 'revoked_at' => $invite->revoked_at?->toIso8601String()]]);
    }
}
