<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona flag revoked_by_admin em marketplace_subscriptions e
 * marketplace_order_items via loop unificado. Forma raw Builder usada por §26 — a migração
 * altera várias tabelas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        foreach (['marketplace_subscriptions', 'marketplace_order_items'] as $table) {
            $schema->table($table, function (Blueprint $t) {
                $t->boolean('revoked_by_admin')->default(false)->after('license_revoked_at');
            });
        }
    },

    'down' => function (Builder $schema) {
        foreach (['marketplace_subscriptions', 'marketplace_order_items'] as $table) {
            $schema->table($table, function (Blueprint $t) {
                $t->dropColumn('revoked_by_admin');
            });
        }
    },
];
