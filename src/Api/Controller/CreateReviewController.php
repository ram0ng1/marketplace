<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Review;

class CreateReviewController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        if (! (bool) $this->settings->get('marketplace.allow_reviews', true)) {
            return new JsonResponse(['error' => 'reviews_disabled'], 403);
        }

        $productId = (int) ($request->getQueryParams()['id'] ?? null);
        $body = (array) $request->getParsedBody();
        $rating = max(1, min(5, (int) ($body['rating'] ?? 0)));
        $comment = trim((string) ($body['comment'] ?? ''));

        if ((bool) $this->settings->get('marketplace.require_purchase_to_review', true)) {
            $hasBought = Order::where('user_id', $actor->id)
                ->where('payment_status', 'paid')
                ->whereHas('items', fn($q) => $q->where('product_id', $productId))
                ->exists();
            if (! $hasBought) {
                return new JsonResponse(['error' => 'purchase_required'], 403);
            }
        }

        $review = Review::updateOrCreate(
            ['user_id' => $actor->id, 'product_id' => $productId],
            ['rating' => $rating, 'comment' => $comment, 'approved' => true]
        );

        return new JsonResponse(['data' => [
            'id'         => $review->id,
            'rating'     => $review->rating,
            'comment'    => $review->comment,
            'created_at' => $review->created_at?->toIso8601String(),
        ]], 201);
    }
}
