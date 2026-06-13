<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerReviewService;

/**
 * Aprova ou reprova (volta a pendente) uma avaliação de vendedor. Recalcula a
 * nota da loja, que só conta as avaliações aprovadas.
 */
class UpdateSellerReviewController extends AbstractAdminController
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

        $body = (array) $request->getParsedBody();
        $review->approved = filter_var($body['approved'] ?? true, FILTER_VALIDATE_BOOLEAN);
        $review->save();

        $seller = Seller::query()->find($review->seller_id);
        if ($seller !== null) {
            $this->reviews->recompute($seller);
        }

        return new JsonResponse(['data' => ['id' => $id, 'approved' => (bool) $review->approved]]);
    }
}
