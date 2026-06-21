<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Índices compostos para o pior caso (loja com milhares de produtos):
 *  - marketplace_reviews(product_id, approved): a listagem da loja faz
 *    withCount/withAvg de reviews aprovadas por produto.
 *  - marketplace_seller_reviews(seller_id, approved): rollup da nota do
 *    vendedor + vitrine + moderação.
 *  - marketplace_products(active, visibility): filtro principal da listagem.
 *
 * Idempotente e portável (MySQL/PostgreSQL/SQLite): cada índice só é criado se
 * a tabela existir; um índice já presente é absorvido pelo try/catch. Forma raw
 * Builder, recomendada para operações só-de-índice.
 */
return [
    'up' => function (Builder $schema) {
        $add = function (string $table, callable $cb) use ($schema) {
            if (! $schema->hasTable($table)) {
                return;
            }
            try {
                $schema->table($table, $cb);
            } catch (\Throwable $e) {
                throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'duplicate'), $e);
            }
        };

        $add('marketplace_reviews', function (Blueprint $t) {
            $t->index(['product_id', 'approved'], 'mp_reviews_pid_approved_idx');
        });
        $add('marketplace_seller_reviews', function (Blueprint $t) {
            $t->index(['seller_id', 'approved'], 'mp_seller_reviews_seller_approved_idx');
        });
        $add('marketplace_products', function (Blueprint $t) {
            $t->index(['active', 'visibility'], 'mp_products_active_visibility_idx');
        });
    },
    'down' => function (Builder $schema) {
        $drop = function (string $table, string $index) use ($schema) {
            if (! $schema->hasTable($table)) {
                return;
            }
            try {
                $schema->table($table, fn (Blueprint $t) => $t->dropIndex($index));
            } catch (\Throwable $e) {
                throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'check that'), $e);
            }
        };

        $drop('marketplace_reviews', 'mp_reviews_pid_approved_idx');
        $drop('marketplace_seller_reviews', 'mp_seller_reviews_seller_approved_idx');
        $drop('marketplace_products', 'mp_products_active_visibility_idx');
    },
];
