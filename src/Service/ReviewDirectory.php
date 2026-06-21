<?php

namespace Ramon\Marketplace\Service;

use Ramon\Marketplace\Review;
use Ramon\Marketplace\SellerReview;

/**
 * Cache (por request) da contagem de avaliações APROVADAS escritas por cada
 * usuário (reviews de produto + reviews de vendedor). Registrado como singleton:
 * carrega os dois mapas em 2 queries agrupadas na primeira consulta e reusa,
 * evitando N+1 no campo `marketplaceReviewsCount` do UserResource em listagens.
 * Espelha o padrão do SellerDirectory.
 */
class ReviewDirectory
{
    /** @var array<int, int>|null */
    private ?array $counts = null;

    public function reviewsCount(int $userId): int
    {
        if ($this->counts === null) {
            $this->counts = [];

            $product = Review::query()
                ->where('approved', true)
                ->groupBy('user_id')
                ->selectRaw('user_id, COUNT(*) as c')
                ->pluck('c', 'user_id');
            foreach ($product as $uid => $c) {
                $this->counts[(int) $uid] = (int) $c;
            }

            $seller = SellerReview::query()
                ->where('approved', true)
                ->groupBy('author_id')
                ->selectRaw('author_id as user_id, COUNT(*) as c')
                ->pluck('c', 'user_id');
            foreach ($seller as $uid => $c) {
                $this->counts[(int) $uid] = ($this->counts[(int) $uid] ?? 0) + (int) $c;
            }

            // Recebidas: avaliações da LOJA do usuário (seller reviews sobre lojas
            // que ele possui). A aba Reviews junta escritas + recebidas.
            $received = SellerReview::query()
                ->join('marketplace_sellers', 'marketplace_sellers.id', '=', 'marketplace_seller_reviews.seller_id')
                ->where('marketplace_seller_reviews.approved', true)
                ->groupBy('marketplace_sellers.user_id')
                ->selectRaw('marketplace_sellers.user_id as uid, COUNT(*) as c')
                ->pluck('c', 'uid');
            foreach ($received as $uid => $c) {
                $this->counts[(int) $uid] = ($this->counts[(int) $uid] ?? 0) + (int) $c;
            }
        }

        return $this->counts[$userId] ?? 0;
    }
}
