<?php

namespace Ramon\Marketplace\Service;

use Ramon\Marketplace\Seller;

/**
 * Cache (por request) do conjunto de user_ids com loja ATIVA. Registrado como
 * singleton — em php-fpm o container é por-request, então o set é carregado uma
 * única vez por request e reutilizado, evitando o N+1 do campo
 * `marketplaceSellerActive` do UserResource (que rodava 1 query por usuário em
 * listagens). Carrega preguiçosamente na primeira consulta.
 */
class SellerDirectory
{
    /** @var array<int, true>|null */
    private ?array $activeUserIds = null;

    public function isActiveSeller(int $userId): bool
    {
        if ($this->activeUserIds === null) {
            $ids = Seller::query()
                ->where('status', Seller::STATUS_ACTIVE)
                ->pluck('user_id')
                ->all();
            $this->activeUserIds = [];
            foreach ($ids as $id) {
                $this->activeUserIds[(int) $id] = true;
            }
        }

        return isset($this->activeUserIds[$userId]);
    }
}
