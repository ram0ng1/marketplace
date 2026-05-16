<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Database\ConnectionInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\ProductGrant;
use Ramon\Marketplace\ProductInvite;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\ProductOwnership;

class ClaimProductInviteController implements RequestHandlerInterface
{
    public function __construct(
        protected ConnectionInterface $db,
        protected OrderFactory $factory,
        protected ProductOwnership $ownership,
        protected Config $config,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $token = trim((string) ($request->getQueryParams()['token'] ?? ''));
        if ($token === '' || strlen($token) < 16 || strlen($token) > 64) {
            throw new RouteNotFoundException();
        }
        $tokenHash = ProductInvite::hashToken($token);

        $exists = ProductInvite::where('token_hash', $tokenHash)->exists();
        if (! $exists) throw new RouteNotFoundException();

        try {
            $result = $this->db->transaction(function () use ($tokenHash, $actor) {
                $invite = ProductInvite::where('token_hash', $tokenHash)->lockForUpdate()->first();
                if (! $invite) {
                    return ['error' => 'not_found'];
                }
                if ($invite->isRevoked()) {
                    return ['error' => 'revoked'];
                }
                if ($invite->isExpired()) {
                    return ['error' => 'expired'];
                }
                $product = $invite->product()->first();
                if (! $product || ! $product->active) {
                    return ['error' => 'product_unavailable'];
                }

                $isComp  = $invite->isComp();
                $isTrial = ! $isComp && $invite->hasTrial();
                $isFree  = ! $isComp && ! $isTrial && $product->isFree();
                $createsOrder = $isComp || $isTrial || $isFree;

                if ($createsOrder) {
                    $existing = $this->factory->findActiveOrder($actor, $product);
                    if ($existing) {
                        return [
                            'order'     => $existing,
                            'grant'     => null,
                            'product'   => $product,
                            'invite'    => $invite,
                            'mode'      => $this->modeLabel($isComp, $isTrial, $isFree),
                            'duplicate' => true,
                        ];
                    }
                } else {
                    if ($this->factory->findActiveOrder($actor, $product)) {
                        return [
                            'order'             => null,
                            'grant'             => null,
                            'product'           => $product,
                            'invite'            => $invite,
                            'mode'              => 'paid',
                            'duplicate'         => true,
                            'already_purchased' => true,
                        ];
                    }
                    if ($this->ownership->hasActiveGrant($actor, $product)) {
                        return [
                            'order'     => null,
                            'grant'     => $this->findGrant($actor->id, $product->id),
                            'product'   => $product,
                            'invite'    => $invite,
                            'mode'      => 'paid',
                            'duplicate' => true,
                        ];
                    }
                }

                if ($invite->isExhausted()) {
                    return ['error' => 'exhausted'];
                }

                if ($createsOrder) {
                    $factoryResult = $this->factory->createGrantOrder(
                        $actor,
                        $product,
                        $invite,
                        null,
                        $isTrial ? (int) $invite->trial_days : 0,
                    );
                    if ($factoryResult['created']) {
                        $invite->increment('used_count');
                    }

                    if ($isTrial && $factoryResult['created']) {
                        ProductGrant::firstOrCreate(
                            ['product_id' => $product->id, 'user_id' => $actor->id],
                            ['invite_id' => $invite->id]
                        );
                    }

                    return [
                        'order'     => $factoryResult['order'],
                        'grant'     => null,
                        'product'   => $product,
                        'invite'    => $invite,
                        'mode'      => $this->modeLabel($isComp, $isTrial, $isFree),
                        'duplicate' => $factoryResult['duplicate'],
                    ];
                }

                $grant = ProductGrant::create([
                    'product_id' => $product->id,
                    'user_id'    => $actor->id,
                    'invite_id'  => $invite->id,
                ]);
                $invite->increment('used_count');

                return [
                    'order'     => null,
                    'grant'     => $grant,
                    'product'   => $product,
                    'invite'    => $invite,
                    'mode'      => 'paid',
                    'duplicate' => false,
                ];
            });
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] invite claim failed: ' . $e->getMessage(), [
                'token' => substr($token, 0, 8) . '…',
                'user'  => $actor->id,
            ]);
            return new JsonResponse(['error' => 'claim_failed'], 500);
        }

        if (isset($result['error'])) {
            $code = $result['error'] === 'not_found' ? 404 : 410;
            return new JsonResponse(['error' => $result['error']], $code);
        }

        $product = $result['product'];

        return new JsonResponse(['data' => [
            'mode'              => $result['mode'],
            'duplicate'         => (bool) $result['duplicate'],
            'already_purchased' => (bool) ($result['already_purchased'] ?? false),
            'product_id'        => $product->id,
            'order_id'          => $result['order']?->id,
            'reference'         => $result['order']?->reference,
            'redirect'          => $this->productUrl($product),
        ]]);
    }

    protected function modeLabel(bool $isComp, bool $isTrial, bool $isFree): string
    {
        if ($isComp)  return 'comp';
        if ($isTrial) return 'trial';
        if ($isFree)  return 'free';
        return 'paid';
    }

    protected function findGrant(int $userId, int $productId): ?ProductGrant
    {
        return ProductGrant::where('user_id', $userId)
            ->where('product_id', $productId)
            ->whereNull('revoked_at')
            ->first();
    }

    protected function productUrl(Product $product): string
    {
        $base = rtrim((string) $this->config->url(), '/');
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            return $base . '/extension/' . $v . '/' . $n;
        }
        if ($product->slug) {
            return $base . '/item/' . $product->slug;
        }
        return $base . '/product/' . $product->id;
    }
}
