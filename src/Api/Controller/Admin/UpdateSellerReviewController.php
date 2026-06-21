<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Notification\NotificationSyncer;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Notification\SellerReviewApprovedBlueprint;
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
        protected NotificationSyncer $notifications,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $review = SellerReview::query()->find($id);
        if ($review === null) {
            throw new RouteNotFoundException();
        }

        $oldApproved = (bool) $review->approved;

        $body = (array) $request->getParsedBody();
        $review->approved = filter_var($body['approved'] ?? true, FILTER_VALIDATE_BOOLEAN);
        $review->save();

        $seller = Seller::query()->find($review->seller_id);
        if ($seller !== null) {
            $this->reviews->recompute($seller);
        }

        if (! $oldApproved && (bool) $review->approved) {
            $author = $review->author;
            if ($author !== null && $seller !== null) {
                $owner = $seller->user;
                $storeName = (string) $seller->store_name;
                $storeUsername = $owner !== null ? (string) $owner->username : '';
                $this->notifications->sync(
                    new SellerReviewApprovedBlueprint($review, $author, $storeName, $storeUsername),
                    [$author]
                );
            }
        }

        return new JsonResponse(['data' => ['id' => $id, 'approved' => (bool) $review->approved]]);
    }
}
