<?php

namespace Ramon\Marketplace\Support;

use Ramon\Marketplace\Seller;

/**
 * Serialização da loja para a API. Ponto único de verdade do shape, para que
 * ShowMyStore/SaveMyStore/Admin não divirjam — e, crucialmente, para garantir
 * que `stripe_account_id` (segredo cifrado) NUNCA vaze num payload.
 */
class SellerPresenter
{
    /**
     * Visão do próprio dono / pública da loja.
     *
     * @return array<string, mixed>
     */
    public static function forOwner(Seller $s): array
    {
        return [
            'id'              => (int) $s->id,
            'store_name'      => $s->store_name,
            'store_slug'      => $s->store_slug,
            'bio'             => $s->bio,
            'logo'            => $s->logo,
            'status'          => $s->status,
            'verified'        => (bool) $s->getAttribute('verified'),
            'connected'       => $s->isConnected(),
            'charges_enabled' => (bool) $s->charges_enabled,
            'payouts_enabled' => (bool) $s->payouts_enabled,
            'commission_rate' => $s->commission_rate !== null ? (float) $s->commission_rate : null,
            'rating_avg'      => (float) $s->rating_avg,
            'rating_count'    => (int) $s->rating_count,
            'created_at'      => $s->created_at?->toIso8601String(),
        ];
    }

    /**
     * Visão administrativa: adiciona dados do usuário e contagem de produtos.
     *
     * @return array<string, mixed>
     */
    public static function forAdmin(Seller $s): array
    {
        $base = self::forOwner($s);
        $base['user'] = $s->user ? [
            'id'           => (int) $s->user->id,
            'username'     => $s->user->username,
            'display_name' => $s->user->display_name,
        ] : null;
        $base['products_count'] = (int) ($s->products_count ?? $s->products()->count());

        return $base;
    }
}
