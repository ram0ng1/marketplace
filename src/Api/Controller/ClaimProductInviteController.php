<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Invite\InviteClaimExecutor;
use Ramon\Marketplace\Service\Invite\InviteClaimGate;

class ClaimProductInviteController implements RequestHandlerInterface
{
    public function __construct(
        protected InviteClaimGate $gate,
        protected InviteClaimExecutor $executor,
        protected Config $config,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $tokenHash = $this->gate->resolveTokenHash($request);

        try {
            $result = $this->executor->execute($tokenHash, $actor);
        } catch (\Throwable $e) {
            $this->logger->error('[marketplace] invite claim failed: ' . $e->getMessage(), [
                'token' => $this->gate->obfuscateToken($request),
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
