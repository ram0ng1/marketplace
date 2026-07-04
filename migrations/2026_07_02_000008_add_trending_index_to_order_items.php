<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Índice composto para a ordenação "em alta" (trending): contagem de vendas por
 * produto numa janela recente. Sem ele, a subquery correlacionada varre
 * order_items inteiro por produto (§38.3). Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) {
            return;
        }
        $schema->table('marketplace_order_items', function (Blueprint $table) {
            $table->index(['product_id', 'created_at'], 'mp_order_items_product_created_idx');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) {
            return;
        }
        $schema->table('marketplace_order_items', function (Blueprint $table) {
            $table->dropIndex('mp_order_items_product_created_idx');
        });
    },
];
