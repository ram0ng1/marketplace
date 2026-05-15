<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Garante que um order_item nunca tenha mais de 1 asset reservado
 * (defesa contra race condition de duplo claim concorrente). MySQL
 * permite múltiplos NULLs em índice UNIQUE, então isso só restringe
 * os assets já claimed.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;
        // Tenta criar — se já existir, swallow. Mais simples e portável
        // que listar índices via Doctrine (que pode não estar disponível
        // em todas as instalações Flarum).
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
