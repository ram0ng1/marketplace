<?php

namespace Ramon\Marketplace\Service;

use Closure;
use Ramon\Marketplace\Review;
use Ramon\Marketplace\SellerReview;

/**
 * Contagem de avaliações APROVADAS ligadas a cada usuário (reviews de produto
 * escritas + reviews de vendedor escritas + reviews recebidas pela loja dele),
 * usada no campo `marketplaceReviewsCount` do UserResource.
 *
 * Segue o EloquentBuffer do core: `defer()` só registra o id e devolve um valor
 * diferido; o serializer resolve os diferidos depois de varrer todos os
 * recursos, então uma única query agrupada cobre exatamente os usuários da
 * resposta, em vez de agregar as tabelas inteiras a cada página do fórum. Ids
 * já resolvidos no processo não voltam ao banco (a home serializa usuários em
 * várias passadas).
 */
class ReviewDirectory
{
    private const MAX_CACHED = 5000;

    /** @var array<int, true> */
    private array $pending = [];

    /** @var array<int, int> */
    private array $counts = [];

    public function defer(int $userId): Closure
    {
        if (! isset($this->counts[$userId])) {
            $this->pending[$userId] = true;
        }

        return function () use ($userId): int {
            if (! isset($this->counts[$userId])) {
                $this->pending[$userId] = true;
            }
            $this->flush();

            return $this->counts[$userId] ?? 0;
        };
    }

    private function flush(): void
    {
        if ($this->pending === []) {
            return;
        }

        $ids = array_keys($this->pending);
        $this->pending = [];

        if (count($this->counts) > self::MAX_CACHED) {
            $this->counts = [];
        }

        foreach ($ids as $id) {
            $this->counts[$id] = 0;
        }

        $written = Review::query()->toBase()
            ->where('approved', true)
            ->whereIn('user_id', $ids)
            ->groupBy('user_id')
            ->selectRaw('user_id as uid, COUNT(*) as c');

        $sellerWritten = SellerReview::query()->toBase()
            ->where('approved', true)
            ->whereIn('author_id', $ids)
            ->groupBy('author_id')
            ->selectRaw('author_id as uid, COUNT(*) as c');

        $received = SellerReview::query()->toBase()
            ->join('marketplace_sellers', 'marketplace_sellers.id', '=', 'marketplace_seller_reviews.seller_id')
            ->where('marketplace_seller_reviews.approved', true)
            ->whereIn('marketplace_sellers.user_id', $ids)
            ->groupBy('marketplace_sellers.user_id')
            ->selectRaw('marketplace_sellers.user_id as uid, COUNT(*) as c');

        foreach ($written->unionAll($sellerWritten)->unionAll($received)->get() as $row) {
            $this->counts[(int) $row->uid] = ($this->counts[(int) $row->uid] ?? 0) + (int) $row->c;
        }
    }
}
