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
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerGate;
use Ramon\Marketplace\Service\SellerReviewService;

/**
 * O dono da loja responde a uma avaliação recebida. Só o vendedor da loja (ou
 * admin) pode responder — SellerGate::ownsStore. Resposta saneada (§9).
 */
class SellerReviewReplyController implements RequestHandlerInterface
{
    public function __construct(
        protected SellerReviewService $reviews,
        protected SellerGate $gate,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $reviewId = (int) ($request->getQueryParams()['id'] ?? 0);
        $review = SellerReview::query()->find($reviewId);
        if ($review === null) {
            throw new RouteNotFoundException();
        }

        $seller = Seller::query()->find($review->seller_id);
        if ($seller === null || ! $this->gate->ownsStore($actor, $seller)) {
            throw new PermissionDeniedException();
        }

        $body = (array) $request->getParsedBody();
        $reply = $this->reviews->sanitize((string) ($body['reply'] ?? ''), 1000);
        $review->seller_reply = $reply !== '' ? $reply : null;
        $review->save();

        return new JsonResponse(['data' => [
            'id'           => (int) $review->id,
            'seller_reply' => $review->seller_reply,
        ]]);
    }
}
