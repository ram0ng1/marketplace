<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Coupon;
use Ramon\Marketplace\Seller;

/**
 * Cria (POST) ou atualiza (PATCH) um cupom do PRÓPRIO vendedor. O desconto
 * incide só nos itens desse vendedor e é ele quem o absorve no split. O
 * `new_users_only` (conceito da plataforma) fica sempre falso aqui.
 *
 * Limite anti-abuso: no máximo MAX_COUPONS cupons por loja, para uma loja não
 * poluir o espaço global de códigos (unique) nem gerar carga desmedida.
 */
class SaveMyCouponController implements RequestHandlerInterface
{
    protected const MAX_COUPONS = 50;

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null || ! $seller->isActive()) {
            throw new PermissionDeniedException();
        }

        $id   = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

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

        $startsAt  = ! empty($body['starts_at'])  ? $this->parseDate($body['starts_at'])  : null;
        $expiresAt = ! empty($body['expires_at']) ? $this->parseDate($body['expires_at']) : null;
        if ($startsAt && $expiresAt && $expiresAt->lte($startsAt)) {
            return new JsonResponse(['error' => 'invalid_window'], 422);
        }

        $coupon = $id > 0 ? $this->ownedCoupon($id, $seller) : null;
        if ($id > 0 && $coupon === null) {
            throw new RouteNotFoundException();
        }

        $codeOwner = Coupon::query()->where('code', $code)->first();
        if ($codeOwner !== null && (int) $codeOwner->id !== (int) ($coupon->id ?? 0)) {
            return new JsonResponse(['error' => 'duplicate_code'], 422);
        }

        if ($coupon === null) {
            $count = Coupon::query()->where('seller_id', (int) $seller->id)->count();
            if ($count >= self::MAX_COUPONS) {
                return new JsonResponse(['error' => 'too_many_coupons'], 422);
            }
            $coupon = new Coupon();
            $coupon->seller_id = (int) $seller->id;
        }

        $coupon->code            = $code;
        $coupon->discount_type   = $type;
        $coupon->discount_value  = $val;
        $coupon->max_redemptions = max(0, (int) ($body['max_redemptions'] ?? 0));
        $coupon->new_users_only  = false;
        $coupon->active          = (bool) ($body['active'] ?? true);
        $coupon->starts_at       = $startsAt;
        $coupon->expires_at      = $expiresAt;

        // Escopo de produto: o vendedor só pode restringir aos PRÓPRIOS produtos
        // (o cupom já incide só nos itens dele; aqui refina para alguns deles).
        $scope = Coupon::normalizeProductScope($body['product_scope'] ?? 'all', $body['product_ids'] ?? null);
        if ($scope['product_scope'] !== 'all' && $scope['product_ids'] !== null) {
            $own = \Ramon\Marketplace\Product::query()
                ->where('seller_id', (int) $seller->id)
                ->whereIn('id', $scope['product_ids'])
                ->pluck('id')->map(fn ($v) => (int) $v)->values()->all();
            $scope['product_ids'] = $own === [] ? null : $own;
            if ($scope['product_ids'] === null) {
                $scope['product_scope'] = 'all';
            }
        }
        $coupon->product_scope = $scope['product_scope'];
        $coupon->product_ids   = $scope['product_ids'];

        $coupon->save();

        return new JsonResponse(['data' => [
            'id'              => (int) $coupon->id,
            'code'            => $coupon->code,
            'discount_type'   => $coupon->discount_type,
            'discount_value'  => (float) $coupon->discount_value,
            'product_scope'   => $coupon->product_scope ?: 'all',
            'product_ids'     => is_array($coupon->product_ids) ? array_map('intval', $coupon->product_ids) : [],
            'max_redemptions' => (int) $coupon->max_redemptions,
            'times_redeemed'  => (int) $coupon->times_redeemed,
            'active'          => (bool) $coupon->active,
            'starts_at'       => $coupon->starts_at?->toIso8601String(),
            'expires_at'      => $coupon->expires_at?->toIso8601String(),
        ]], $id > 0 ? 200 : 201);
    }

    protected function ownedCoupon(int $id, Seller $seller): ?Coupon
    {
        return Coupon::query()
            ->whereKey($id)
            ->where('seller_id', (int) $seller->id)
            ->first();
    }

    protected function parseDate(mixed $raw): ?Carbon
    {
        try {
            return Carbon::parse((string) $raw);
        } catch (\Throwable) {
            return null;
        }
    }
}
