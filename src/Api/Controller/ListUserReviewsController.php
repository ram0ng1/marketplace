<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Review;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;

/**
 * Avaliações APROVADAS escritas por um usuário (reviews de produto + de
 * vendedor), para a aba "Reviews" do perfil. Público: mostra só o que já está
 * aprovado/visível. Mescladas e ordenadas por data desc.
 */
class ListUserReviewsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $userId = (int) ($request->getQueryParams()['id'] ?? 0);
        $user = User::query()->find($userId);
        if ($user === null) {
            throw new RouteNotFoundException();
        }

        $items = [];

        /** @var \Illuminate\Database\Eloquent\Collection<int, Review> $productReviews */
        $productReviews = Review::query()
            ->with('product:id,name,slug')
            ->where('user_id', $userId)
            ->where('approved', true)
            ->orderByDesc('created_at')
            ->limit(60)
            ->get();
        foreach ($productReviews as $r) {
            $items[] = [
                'id'          => 'p' . $r->id,
                'review_id'   => (int) $r->id,
                'type'        => 'product',
                'rating'      => (int) $r->rating,
                'body'        => $r->getAttribute('comment'),
                'target_name' => $r->product?->name,
                'target_id'   => $r->product ? (int) $r->product->id : null,
                'created_at'  => $r->getAttribute('created_at')?->toIso8601String(),
            ];
        }

        /** @var \Illuminate\Database\Eloquent\Collection<int, SellerReview> $sellerReviews */
        $sellerReviews = SellerReview::query()
            ->with('seller:id,store_name,store_slug,user_id')
            ->where('author_id', $userId)
            ->where('approved', true)
            ->orderByDesc('created_at')
            ->limit(60)
            ->get();
        foreach ($sellerReviews as $r) {
            $seller = $r->seller;
            $items[] = [
                'id'           => 's' . $r->id,
                'review_id'    => (int) $r->id,
                'type'         => 'seller',
                'rating'       => (int) $r->rating,
                'body'         => $r->body,
                'seller_id'    => (int) $r->seller_id,
                'product_id'   => $r->product_id !== null ? (int) $r->product_id : null,
                'target_name'  => $seller?->store_name,
                'target_user'  => $seller && $seller->user_id ? (int) $seller->user_id : null,
                'created_at'   => $r->getAttribute('created_at')?->toIso8601String(),
            ];
        }

        // Recebidas: avaliações sobre a(s) loja(s) do usuário.
        $sellerIds = Seller::query()->where('user_id', $userId)->pluck('id')->all();
        if ($sellerIds !== []) {
            /** @var \Illuminate\Database\Eloquent\Collection<int, SellerReview> $received */
            $received = SellerReview::query()
                ->with('author')
                ->whereIn('seller_id', $sellerIds)
                ->where('approved', true)
                ->orderByDesc('created_at')
                ->limit(60)
                ->get();
            foreach ($received as $r) {
                $items[] = [
                    'id'          => 'r' . $r->id,
                    'type'        => 'received',
                    'rating'      => (int) $r->rating,
                    'body'        => $r->body,
                    'target_name' => $r->author->display_name ?? $r->author->username,
                    'created_at'  => $r->getAttribute('created_at')?->toIso8601String(),
                ];
            }
        }

        usort($items, fn ($a, $b) => strcmp((string) $b['created_at'], (string) $a['created_at']));

        return new JsonResponse(['data' => $items]);
    }
}
