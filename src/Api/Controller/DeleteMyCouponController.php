<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\CouponService;

/**
 * Remove um cupom do próprio vendedor. As redenções já feitas ficam pelo
 * cascade da FK; o cupom Stripe (se existir) é apagado no melhor esforço.
 */
class DeleteMyCouponController implements RequestHandlerInterface
{
    public function __construct(protected CouponService $coupons) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            throw new PermissionDeniedException();
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $coupon = Coupon::query()
            ->whereKey($id)
            ->where('seller_id', (int) $seller->id)
            ->first();
        if ($coupon === null) {
            throw new RouteNotFoundException();
        }

        $this->coupons->deleteStripeCoupon($coupon);
        $coupon->delete();

        return new EmptyResponse(204);
    }
}
