<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Service\CouponService;

class CreateCouponController extends AbstractAdminController
{
    public function __construct(protected CouponService $coupons) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $body = $request->getParsedBody() ?? [];
        $code = strtoupper(trim((string) ($body['code'] ?? '')));
        $type = (string) ($body['discount_type'] ?? 'percent');
        $val  = (float) ($body['discount_value'] ?? 0);

        if ($code === '' || ! preg_match('/^[A-Z0-9_-]{3,60}$/', $code)) {
            return new JsonResponse(['error' => 'invalid_code'], 422);
        }
        if (! in_array($type, ['percent', 'fixed'], true)) {
            return new JsonResponse(['error' => 'invalid_type'], 422);
        }
        if ($val <= 0 || ($type === 'percent' && $val > 100)) {
            return new JsonResponse(['error' => 'invalid_value'], 422);
        }
        if (Coupon::where('code', $code)->exists()) {
            return new JsonResponse(['error' => 'duplicate_code'], 422);
        }

        $scope = Coupon::normalizeProductScope($body['product_scope'] ?? 'all', $body['product_ids'] ?? null);

        $coupon = new Coupon([
            'code'            => $code,
            'discount_type'   => $type,
            'discount_value'  => $val,
            'product_scope'   => $scope['product_scope'],
            'product_ids'     => $scope['product_ids'],
            'max_redemptions' => (int) ($body['max_redemptions'] ?? 0),
            'new_users_only'  => (bool) ($body['new_users_only'] ?? false),
            'active'          => (bool) ($body['active'] ?? true),
            'starts_at'       => ! empty($body['starts_at'])  ? Carbon::parse($body['starts_at'])  : null,
            'expires_at'      => ! empty($body['expires_at']) ? Carbon::parse($body['expires_at']) : null,
        ]);
        $coupon->save();

        try {
            $this->coupons->ensureStripeCoupon($coupon);
        } catch (\Throwable $e) {
        }

        return new JsonResponse(['data' => [
            'id' => $coupon->id, 'code' => $coupon->code,
            'stripe_coupon_id' => $coupon->stripe_coupon_id,
        ]], 201);
    }
}
