<?php

namespace Ramon\Marketplace\Service;

use Closure;
use Ramon\Marketplace\Seller;

/**
 * Quais usuários têm loja ATIVA, para o campo `marketplaceSellerActive` do
 * UserResource. Mesmo molde do ReviewDirectory: `defer()` acumula os ids da
 * resposta e o primeiro diferido resolvido carrega todos numa query `whereIn`,
 * em vez de ler a tabela inteira de vendedores a cada página.
 */
class SellerDirectory
{
    private const MAX_CACHED = 5000;

    /** @var array<int, true> */
    private array $pending = [];

    /** @var array<int, bool> */
    private array $active = [];

    public function defer(int $userId): Closure
    {
        if (! isset($this->active[$userId])) {
            $this->pending[$userId] = true;
        }

        return function () use ($userId): bool {
            if (! isset($this->active[$userId])) {
                $this->pending[$userId] = true;
            }
            $this->flush();

            return $this->active[$userId] ?? false;
        };
    }

    private function flush(): void
    {
        if ($this->pending === []) {
            return;
        }

        $ids = array_keys($this->pending);
        $this->pending = [];

        if (count($this->active) > self::MAX_CACHED) {
            $this->active = [];
        }

        foreach ($ids as $id) {
            $this->active[$id] = false;
        }

        $activeIds = Seller::query()
            ->where('status', Seller::STATUS_ACTIVE)
            ->whereIn('user_id', $ids)
            ->pluck('user_id');

        foreach ($activeIds as $id) {
            $this->active[(int) $id] = true;
        }
    }
}
