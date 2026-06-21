<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerReviewService;

/**
 * Remove uma avaliação de vendedor (moderação) e recalcula a nota da loja.
 */
class DeleteSellerReviewController extends AbstractAdminController
{
    public function __construct(
        protected SellerReviewService $reviews,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $review = SellerReview::query()->find($id);
        if ($review === null) {
            throw new RouteNotFoundException();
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
