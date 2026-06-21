<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Review;

class CreateReviewController implements RequestHandlerInterface
{
    /** Max comment length. Anything above this is review stuffing. */
    protected const MAX_COMMENT_LEN = 2000;

    /** Rate limit per (user, product) — wide enough for legitimate edits. */
    protected const MAX_PER_MINUTE = 5;

    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        if (! (bool) $this->settings->get('marketplace.allow_reviews', true)) {
            return new JsonResponse(['error' => 'reviews_disabled'], 403);
        }

        $productId = (int) ($request->getQueryParams()['id'] ?? null);
        if ($productId <= 0) {
            return new JsonResponse(['error' => 'invalid_product'], 422);
        }

        $bucket = sprintf(
            'mp.review.try.%d.%d.%d',
            (int) $actor->id, $productId, floor(time() / 60)
        );
        $hits = (int) $this->cache->get($bucket, 0);
        if ($hits >= self::MAX_PER_MINUTE) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $hits + 1, 60);

        $body = (array) $request->getParsedBody();
        $rating = max(1, min(5, (int) ($body['rating'] ?? 0)));
        $rawComment = mb_substr((string) ($body['comment'] ?? ''), 0, self::MAX_COMMENT_LEN);
        $comment = trim($rawComment);

        $comment = strip_tags($comment);
        $comment = str_replace(["\0", "\r"], ['', ''], $comment);
        $comment = preg_replace('/\s{3,}/u', "  ", $comment) ?? $comment;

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
