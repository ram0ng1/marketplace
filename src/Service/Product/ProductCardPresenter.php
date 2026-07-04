<?php

namespace Ramon\Marketplace\Service\Product;

use Ramon\Marketplace\Product;
use Ramon\Marketplace\Tag;

/**
 * Serializa um Product no shape de "card" consumido pela loja (DiscoverView),
 * pela wishlist e por qualquer superfície que renderize a grade de produtos.
 * Fonte única de verdade para o shape — evita drift entre call sites (§38.6).
 */
class ProductCardPresenter
{
    /**
     * @return array<string, mixed>
     */
    public static function present(Product $p, bool $owned = false): array
    {
        $tags = $p->relationLoaded('tags')
            ? $p->tags->map(fn (Tag $t) => ['name' => $t->name, 'slug' => $t->slug])->values()->all()
            : [];

        return [
            'id'            => $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'type'          => $p->type,
            'package_name'  => $p->package_name,
            'price'         => (float) $p->price,
            'shipping_cost' => (float) $p->shipping_cost,
            'stock'         => $p->stock,
            'image'         => $p->image,
            'description'   => $p->description,
            'category'      => $p->category ? [
                'id'   => $p->category->id,
                'name' => $p->category->name,
                'slug' => $p->category->slug,
                'type' => $p->category->type,
            ] : null,
            'rating'         => round((float) ($p->rating_avg ?? 0), 2),
            'reviews_count'  => (int) ($p->reviews_count ?? 0),
            'is_open_source' => (bool) $p->is_open_source,
            'featured'       => (bool) $p->featured,
            'on_sale'        => $p->isOnSale(),
            'sale_price'     => $p->isOnSale() ? (float) $p->sale_price : null,
            'tags'           => $tags,
            'billing_cycle'  => $p->billing_cycle ?? 'one_time',
            'price_yearly'   => $p->hasDualBilling() ? (float) $p->price_yearly : null,
            'already_owned'  => $owned,
            'unique_per_buyer' => (bool) $p->unique_per_buyer,
            'pool_available'   => $p->isUniquePerBuyer() ? (int) ($p->pool_available ?? 0) : null,
            'is_book'        => $p->book_id !== null,
            'book'           => $p->linkedBook ? [
                'authors' => $p->linkedBook->authors,
                'format'  => $p->linkedBook->format,
            ] : null,
            'seller'         => $p->seller ? [
                'store_name'   => $p->seller->store_name,
                'username'     => $p->seller->user?->username,
                'rating'       => round((float) $p->seller->rating_avg, 2),
                'rating_count' => (int) $p->seller->rating_count,
            ] : null,
        ];
    }
}
