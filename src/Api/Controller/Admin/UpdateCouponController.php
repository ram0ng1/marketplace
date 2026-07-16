<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Coupon;

class UpdateCouponController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $coupon = Coupon::find($id);
        if (! $coupon) throw new RouteNotFoundException();

        $body = $request->getParsedBody() ?? [];

        if (array_key_exists('active', $body))          $coupon->active          = (bool) $body['active'];
        if (array_key_exists('new_users_only', $body))  $coupon->new_users_only  = (bool) $body['new_users_only'];
        if (array_key_exists('max_redemptions', $body)) $coupon->max_redemptions = (int)  $body['max_redemptions'];
        if (array_key_exists('starts_at', $body))       $coupon->starts_at       = $body['starts_at']  ? Carbon::parse($body['starts_at'])  : null;
        if (array_key_exists('expires_at', $body))      $coupon->expires_at      = $body['expires_at'] ? Carbon::parse($body['expires_at']) : null;

        if (array_key_exists('product_scope', $body) || array_key_exists('product_ids', $body)) {
            $scope = Coupon::normalizeProductScope(
                $body['product_scope'] ?? $coupon->product_scope,
                $body['product_ids']   ?? $coupon->product_ids
            );
            $coupon->product_scope = $scope['product_scope'];
            $coupon->product_ids   = $scope['product_ids'];
        }

        $coupon->save();

        return new JsonResponse(['data' => [
            'id'             => $coupon->id,
            'active'         => (bool) $coupon->active,
            'times_redeemed' => $coupon->times_redeemed,
        ]]);
    }
}
