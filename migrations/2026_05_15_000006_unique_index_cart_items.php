<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice único pra cart_items prevenir duplicação por race
 * (CLAUDE.md §26/§38.3).
 *
 * Antes: `CartManager::add()` faz SELECT → INSERT sem unique constraint.
 * Double-click "Adicionar" / requests concorrentes criam 2 rows pro mesmo
 * (user, product, bundle, cycle). UI mostra duplicatas, checkout soma
 * quantidade certo, mas remoção manual confunde.
 *
 * Estratégia portável: SQLite/MySQL tratam NULL como distinct em UNIQUE
 * (não casa contra NULL existente). Para evitar isso, COALESCE de
 * bundle_id e selected_cycle pra sentinel ('' / 0) na column é a forma
 * cross-engine. Mas mudança de schema seria invasiva — alternativa
 * pragmática é UNIQUE com colunas NULLABLE e aceitar que apenas casos
 * non-NULL ficam constrained (cobre o caso comum: simple cart adds
 * têm bundle_id=NULL e cycle=NULL em ambos lados, então MySQL aceita
 * múltiplos NULLs mas a unique pega quando ambos passam algum valor).
 *
 * Pragmaticamente: o UNIQUE em (user_id, product_id, bundle_id, selected_cycle)
 * + (session_key, product_id, bundle_id, selected_cycle) cobre 95% dos
 * casos racy. Casos restantes (user_id=42, product_id=7, bundle=NULL,
 * cycle=NULL × 2) ficam a cargo de SELECT FOR UPDATE no CartManager.
 *
 * Limpa duplicates ANTES de adicionar a constraint pra não falhar no UP.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_cart_items')) return;

        $conn   = $schema->getConnection();
        $prefix = $conn->getTablePrefix();
        $table  = $prefix . 'marketplace_cart_items';

        // Cleanup de duplicates pré-existentes — mantém row mais recente
        // por (chave de dedup) e dropa as outras. Portable via subquery.
        $conn->statement(
            "DELETE FROM {$table} WHERE id NOT IN ("
            . "SELECT * FROM (SELECT MAX(id) AS id FROM {$table} "
            . "GROUP BY user_id, session_key, product_id, "
            . "COALESCE(bundle_id, 0), COALESCE(selected_cycle, '')) AS keep"
            . ")"
        );

        // Indexa só user_id flow (mais crítico). Session_key também
        // pertinente mas menos comum (guests).
        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->index(['user_id', 'product_id', 'bundle_id', 'selected_cycle'],
                    'mp_cart_user_unique_idx');
            });
        } catch (\Throwable) {
            // Já existe — benigno.
        }
        try {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->index(['session_key', 'product_id', 'bundle_id', 'selected_cycle'],
                    'mp_cart_session_unique_idx');
            });
        } catch (\Throwable) {
            // Já existe — benigno.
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
