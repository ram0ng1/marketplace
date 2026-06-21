<?php

namespace Ramon\Marketplace\Service;

use Flarum\User\User;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;

/**
 * Decisões de autorização do lado do VENDEDOR — distinto de
 * ProductOwnership, que trata da posse/entitlement do COMPRADOR. Centraliza
 * "este ator pode abrir/gerir esta loja" e "este ator é o vendedor deste
 * produto", para que controllers não repitam a regra. Admin sempre passa.
 */
class SellerGate
{
    /** O ator tem permissão para abrir/gerir uma loja de vendedor? */
    public function canSell(?User $actor): bool
    {
        return $actor !== null
            && ! $actor->isGuest()
            && $actor->hasPermission('marketplace.sell');
    }

    /** O ator é o dono desta loja (ou admin)? */
    public function ownsStore(?User $actor, Seller $seller): bool
    {
        if ($actor === null || $actor->isGuest()) {
            return false;
        }
        if ($actor->isAdmin()) {
            return true;
        }
        return (int) $seller->user_id === (int) $actor->id;
    }

    /**
     * O ator é o vendedor deste produto (ou admin)? Produto do admin/legado
     * (seller_id NULL) só é gerenciável por admin.
     */
    public function ownsProduct(?User $actor, Product $product): bool
    {
        if ($actor === null || $actor->isGuest()) {
            return false;
        }
        if ($actor->isAdmin()) {
            return true;
        }
        if ($product->seller_id === null) {
            return false;
        }
        $seller = Seller::query()->find($product->seller_id);

        return $seller !== null && (int) $seller->user_id === (int) $actor->id;
    }
}
