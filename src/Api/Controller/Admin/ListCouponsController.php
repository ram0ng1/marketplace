<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Seller;

class ListCouponsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $coupons = Coupon::orderByDesc('id')->get();

        $sellerIds = $coupons->pluck('seller_id')->filter()->map(fn ($id) => (int) $id)->unique()->values()->all();
        $sellers = ! empty($sellerIds)
            ? Seller::query()->findMany($sellerIds)->keyBy('id')
            : collect();

        $rows = $coupons->map(fn (Coupon $c) => [
            'id'               => $c->id,
            'code'             => $c->code,
            'discount_type'    => $c->discount_type,
            'discount_value'   => (float) $c->discount_value,
            'product_scope'    => $c->product_scope ?: 'all',
            'product_ids'      => is_array($c->product_ids) ? array_map('intval', $c->product_ids) : [],
            'max_redemptions'  => $c->max_redemptions,
            'times_redeemed'   => $c->times_redeemed,
            'new_users_only'   => (bool) $c->new_users_only,
            'active'           => (bool) $c->active,
            'starts_at'        => $c->starts_at?->toIso8601String(),
            'expires_at'       => $c->expires_at?->toIso8601String(),
            'stripe_coupon_id' => $c->stripe_coupon_id,
            'seller_id'        => $c->seller_id !== null ? (int) $c->seller_id : null,
            'seller_name'      => $c->seller_id !== null ? $sellers->get((int) $c->seller_id)?->store_name : null,
            'created_at'       => $c->created_at?->toIso8601String(),
        ]);

        return new JsonResponse(['data' => $rows]);
    }
}
