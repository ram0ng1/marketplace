<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice (composto ou único) em marketplace_orders. Forma raw Builder
 * usada por §26 — `Flarum\Database\Migration` não expõe helper para
 * `$table->index(...)` / `->unique(...)` isolado; a forma `'up' => function (Builder $schema)`
 * é convenção válida quando o helper não cobre a operação.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->index(['user_id', 'payment_status'], 'mp_orders_user_paid_idx');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->dropIndex('mp_orders_user_paid_idx');
        });
    },
];
