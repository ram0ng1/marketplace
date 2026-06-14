<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Liga uma avaliação de loja a um produto específico que o autor comprou daquele
 * vendedor. Opcional (nullable): a review continua valendo sem produto. FK com
 * onDelete set null para a avaliação sobreviver à remoção do produto.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_seller_reviews', 'product_id')) {
            $schema->table('marketplace_seller_reviews', function (Blueprint $table) {
                $table->unsignedInteger('product_id')->nullable()->after('author_id');
                $table->foreign('product_id')
                    ->references('id')->on('marketplace_products')
                    ->onDelete('set null');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_seller_reviews', 'product_id')) {
            $schema->table('marketplace_seller_reviews', function (Blueprint $table) {
                $table->dropForeign(['product_id']);
                $table->dropColumn('product_id');
            });
        }
    },
];
