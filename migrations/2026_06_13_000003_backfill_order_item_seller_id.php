<?php

use Illuminate\Database\Schema\Builder;

/**
 * Backfill de dados: pedidos criados ANTES do fix do CheckoutOrderBuilder
 * nasceram com `marketplace_order_items.seller_id` NULL mesmo para produtos de
 * vendedor — o que quebrava o repasse (SellerSettlement agrupa por seller_id) e
 * a prova de compra das avaliações (SellerReviewService::hasPurchased). Preenche
 * o seller_id a partir do produto onde está nulo. Forma portável (query builder,
 * um UPDATE por produto-com-seller), idempotente (só toca linhas NULL). `down`
 * é no-op (correção de dados).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items') || ! $schema->hasTable('marketplace_products')) {
            return;
        }

        $db = $schema->getConnection();
        $sellerByProduct = $db->table('marketplace_products')
            ->whereNotNull('seller_id')
            ->pluck('seller_id', 'id');

        foreach ($sellerByProduct as $productId => $sellerId) {
            $db->table('marketplace_order_items')
                ->where('product_id', (int) $productId)
                ->whereNull('seller_id')
                ->update(['seller_id' => (int) $sellerId]);
        }
    },
    'down' => fn () => null,
];
