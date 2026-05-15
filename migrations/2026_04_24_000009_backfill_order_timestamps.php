<?php

use Illuminate\Database\Schema\Builder;

/**
 * Backfill de timestamps em Orders/OrderItems criados antes de existirem.
 *
 * Versão portável MySQL/PostgreSQL/SQLite (sem `UPDATE … JOIN` MySQL-only).
 * Usa Query Builder + sub-select correlacionado.
 */
return [
    'up' => function (Builder $schema) {
        $db     = $schema->getConnection();
        $prefix = $db->getTablePrefix();
        $orders = $prefix . 'marketplace_orders';
        $items  = $prefix . 'marketplace_order_items';

        if (! $schema->hasTable('marketplace_orders')) return;
        if (! $schema->hasTable('marketplace_order_items')) return;

        // CURRENT_TIMESTAMP é portável (SQL standard). Funciona em
        // MySQL/MariaDB/PostgreSQL/SQLite.
        $db->table('marketplace_orders')
            ->whereNull('created_at')
            ->update([
                'created_at' => $db->raw('COALESCE(paid_at, CURRENT_TIMESTAMP)'),
            ]);
        $db->table('marketplace_orders')
            ->whereNull('updated_at')
            ->update([
                'updated_at' => $db->raw('created_at'),
            ]);

        // Sub-select correlacionado em vez de UPDATE … JOIN.
        $db->statement(
            "UPDATE {$items} SET created_at = COALESCE("
            . "(SELECT created_at FROM {$orders} WHERE {$orders}.id = {$items}.order_id),"
            . " CURRENT_TIMESTAMP) "
            . "WHERE created_at IS NULL"
        );
        $db->statement(
            "UPDATE {$items} SET updated_at = COALESCE(updated_at, created_at) "
            . "WHERE updated_at IS NULL"
        );
    },
    'down' => function (Builder $schema) {
        // No-op: backfill é seguro manter.
    },
];
