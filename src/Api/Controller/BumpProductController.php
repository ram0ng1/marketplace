<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\BumpService;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Sobe (bump) um produto do próprio vendedor: reordena a listagem e flutua a
 * discussão vinculada. Respeita o intervalo mínimo entre subidas (menor para
 * assinantes premium). Admin sobe qualquer produto.
 */
class BumpProductController implements RequestHandlerInterface
{
    public function __construct(
        protected SellerGate $gate,
        protected BumpService $bump,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        if (! $this->bump->enabled()) {
            return new JsonResponse(['error' => 'bump_disabled'], 403);
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $product)) {
            throw new PermissionDeniedException();
        }

        $next = $this->bump->nextAllowedAt($product, $actor);
        if ($next !== null) {
            return new JsonResponse([
                'error'        => 'cooldown',
                'next_bump_at' => $next->toIso8601String(),
                'retry_after'  => max(0, $next->diffInSeconds(\Carbon\Carbon::now())),
            ], 429);
        }

        $this->bump->bump($product, $actor);

        return new JsonResponse(['data' => [
            'id'            => (int) $product->id,
            'bumped_at'     => $product->bumped_at?->toIso8601String(),
            'next_bump_at'  => $this->bump->nextAllowedAt($product, $actor)?->toIso8601String(),
            'cooldown_hours' => $this->bump->cooldownHours($actor),
        ]]);
    }
}
