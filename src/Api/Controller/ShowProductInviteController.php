<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\ProductInvite;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\ProductOwnership;

class ShowProductInviteController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected ProductOwnership $ownership,
        protected CacheRepository $cache,
        protected ClientIp $clientIp,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = trim((string) ($request->getQueryParams()['token'] ?? ''));
        if ($token === '' || strlen($token) < 16 || strlen($token) > 64) {
            throw new RouteNotFoundException();
        }

        $bucket = 'mp.invite.show.' . substr(hash('sha256', $this->clientIp->forRequest($request)), 0, 16)
            . '.' . floor(time() / 60);
        $hits = (int) $this->cache->get($bucket, 0);
        if ($hits >= 50) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $hits + 1, 60);

        $invite = ProductInvite::with('product.category')
            ->where('token_hash', ProductInvite::hashToken($token))
            ->first();

        if (! $invite || ! $invite->product) throw new RouteNotFoundException();
        $product = $invite->product;

        $actor = RequestUtil::getActor($request);
        $alreadyClaimed = false;
        if ($actor && ! $actor->isGuest()) {
            $alreadyClaimed = $this->ownership->owns($actor, $product);
        }

        $forumBase = rtrim((string) $this->config->url(), '/');
        $productUrl = $forumBase;
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            $productUrl .= '/extension/' . $v . '/' . $n;
        } elseif ($product->slug) {
            $productUrl .= '/item/' . $product->slug;
        } else {
            $productUrl .= '/product/' . $product->id;
        }

        return new JsonResponse(['data' => [
            'token'           => $token,
            'status'          => $invite->status(),
            'already_claimed' => $alreadyClaimed,
            'expires_at'      => $invite->expires_at?->toIso8601String(),
            'max_uses'        => $invite->max_uses,
            'used_count'      => $invite->used_count,
            'note'            => $invite->note,
            'is_comp'         => $invite->isComp(),
            'trial_days'      => (int) $invite->trial_days,
            'product'         => [
                'id'           => $product->id,
                'name'         => $product->name,
                'slug'         => $product->slug,
                'package_name' => $product->package_name,
                'image'        => $product->image,
                'description'  => $product->description,
                'type'         => $product->type,
                'price'        => (float) $product->price,
                'is_free'      => $product->isFree(),
                'is_composer'  => $product->isComposer(),
                'is_subscription' => $product->isSubscription(),
                'billing_cycle'=> $product->billing_cycle ?? 'one_time',
                'category'     => $product->category?->name,
                'url'          => $productUrl,
            ],
        ]]);
    }
}
