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
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerReviewService;

/**
 * Remove a avaliação de vendedor do PRÓPRIO autor (ou admin). Espelha o
 * DeleteReviewController das reviews de produto: o usuário gerencia as
 * avaliações que escreveu. Recalcula a nota da loja após excluir.
 */
class DeleteSellerReviewUserController implements RequestHandlerInterface
{
    public function __construct(
        protected SellerReviewService $reviews,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $review = SellerReview::query()->find($id);
        if ($review === null) {
            throw new RouteNotFoundException();
        }

        // Só o autor da avaliação (ou um admin) pode removê-la.
        if ((int) $review->author_id !== (int) $actor->id && ! $actor->isAdmin()) {
            throw new PermissionDeniedException();
        }

        $sellerId = (int) $review->seller_id;
        $review->delete();

        $seller = Seller::query()->find($sellerId);
        if ($seller !== null) {
            $this->reviews->recompute($seller);
        }

        return new EmptyResponse(204);
    }
}
