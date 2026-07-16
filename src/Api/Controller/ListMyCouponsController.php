<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Seller;

/**
 * Lista os cupons do PRÓPRIO vendedor. Cupons da plataforma (seller_id NULL)
 * nunca aparecem aqui — só o admin os vê.
 */
class ListMyCouponsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new JsonResponse(['data' => [], 'meta' => ['has_store' => false]]);
        }

        /** @var \Illuminate\Support\Collection<int, Coupon> $rows */
        $rows = Coupon::query()
            ->where('seller_id', (int) $seller->id)
            ->orderBy('id', 'desc')
            ->get();

        $data = $rows->map(fn (Coupon $c) => [
            'id'              => (int) $c->id,
            'code'            => $c->code,
            'discount_type'   => $c->discount_type,
            'discount_value'  => (float) $c->discount_value,
            'product_scope'   => $c->product_scope ?: 'all',
            'product_ids'     => is_array($c->product_ids) ? array_map('intval', $c->product_ids) : [],
            'max_redemptions' => (int) $c->max_redemptions,
            'times_redeemed'  => (int) $c->times_redeemed,
            'active'          => (bool) $c->active,
            'starts_at'       => $c->starts_at?->toIso8601String(),
            'expires_at'      => $c->expires_at?->toIso8601String(),
            'created_at'      => $c->created_at?->toIso8601String(),
        ])->values();

        return new JsonResponse(['data' => $data, 'meta' => ['has_store' => true]]);
    }
}
