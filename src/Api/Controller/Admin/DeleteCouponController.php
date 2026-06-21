<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Service\CouponService;

class DeleteCouponController extends AbstractAdminController
{
    public function __construct(protected CouponService $coupons) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $coupon = Coupon::find($id);
        if (! $coupon) throw new RouteNotFoundException();

        $this->coupons->deleteStripeCoupon($coupon);
        $coupon->delete();

        return new EmptyResponse(204);
    }
}
