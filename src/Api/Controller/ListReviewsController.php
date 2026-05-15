<?php

namespace Ramon\Marketplace\Api\Controller;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Review;

class ListReviewsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['id'] ?? null);
        $rows = Review::with('user')
            ->where('product_id', $productId)
            ->where('approved', true)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn(Review $r) => [
                'id'         => $r->id,
                'user_id'    => $r->user_id,
                'user_name'  => $r->user?->username,
                'avatar_url' => $r->user?->avatar_url,
                'rating'     => $r->rating,
                // Defense-in-depth: rows antigas (pré-sanitizer no Create)
                // podem ter HTML inline. strip_tags na leitura impede
                // stored XSS se algum cliente renderizar via m.trust.
                'comment'    => is_string($r->comment) ? strip_tags($r->comment) : null,
                'created_at' => $r->created_at?->toIso8601String(),
            ]);
        $avg = Review::where('product_id', $productId)->where('approved', true)->avg('rating');
        return new JsonResponse([
            'data' => $rows,
            'meta' => ['average' => round((float) $avg, 2), 'total' => $rows->count()],
        ]);
    }
}
