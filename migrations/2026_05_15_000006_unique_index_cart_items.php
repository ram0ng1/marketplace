<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice (composto ou único) em marketplace_cart_items. Forma raw Builder
 * usada por §26 — `Flarum\Database\Migration` não expõe helper para
 * `$table->index(...)` / `->unique(...)` isolado; a forma `'up' => function (Builder $schema)`
 * é convenção válida quando o helper não cobre a operação.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_cart_items')) return;

        $conn   = $schema->getConnection();
        $prefix = $conn->getTablePrefix();
        $table  = $prefix . 'marketplace_cart_items';

        $conn->statement(
            "DELETE FROM {$table} WHERE id NOT IN ("
            . "SELECT * FROM (SELECT MAX(id) AS id FROM {$table} "
            . "GROUP BY user_id, session_key, product_id, "
            . "COALESCE(bundle_id, 0), COALESCE(selected_cycle, '')) AS keep"
            . ")"
        );

        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->index(['user_id', 'product_id', 'bundle_id', 'selected_cycle'],
                    'mp_cart_user_unique_idx');
            });
        } catch (\Throwable) {
        }
        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->index(['session_key', 'product_id', 'bundle_id', 'selected_cycle'],
                    'mp_cart_session_unique_idx');
            });
        } catch (\Throwable) {
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_cart_items')) return;
        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->dropIndex('mp_cart_user_unique_idx');
            });
        } catch (\Throwable) {}
        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->dropIndex('mp_cart_session_unique_idx');
            });
        } catch (\Throwable) {}
    },
];
