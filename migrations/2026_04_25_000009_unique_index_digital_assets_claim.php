<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice (composto ou único) em marketplace_digital_assets. Forma raw Builder
 * usada por §26 — `Flarum\Database\Migration` não expõe helper para
 * `$table->index(...)` / `->unique(...)` isolado; a forma `'up' => function (Builder $schema)`
 * é convenção válida quando o helper não cobre a operação.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;
        try {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->unique('claimed_by_order_item_id', 'mp_assets_claim_unique');
            });
        } catch (\Throwable) {}
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;
        try {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->dropUnique('mp_assets_claim_unique');
            });
        } catch (\Throwable) {}
    },
];
