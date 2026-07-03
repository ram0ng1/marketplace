<?php

namespace Ramon\Marketplace\Service;

use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Ramon\Marketplace\Job\NotifyPriceDropJob;
use Ramon\Marketplace\Wishlist;

/**
 * Detecta queda de preço de um produto e dispara o alerta para a wishlist.
 * Chamado pelos controllers que editam preço (vendedor e admin) logo após o
 * save. Só despacha o job quando o preço realmente caiu E há alguém
 * acompanhando — mantém o caminho de save barato.
 */
class PriceDropNotifier
{
    public function __construct(
        protected BusDispatcher $bus,
    ) {}

    public function notifyIfDropped(int $productId, float $oldPrice, float $newPrice): void
    {
        if ($productId <= 0 || $newPrice < 0 || $newPrice >= $oldPrice) {
            return;
        }

        $watched = Wishlist::query()->where('product_id', $productId)->exists();
        if (! $watched) {
            return;
        }

        $this->bus->dispatch(new NotifyPriceDropJob($productId, $oldPrice, $newPrice));
    }
}
