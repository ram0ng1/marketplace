<?php

use Illuminate\Database\Schema\Builder;

/**
 * Data migration (backfill de created_at/updated_at em ordens e itens existentes). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        $db     = $schema->getConnection();
        $prefix = $db->getTablePrefix();
        $orders = $prefix . 'marketplace_orders';
        $items  = $prefix . 'marketplace_order_items';

        if (! $schema->hasTable('marketplace_orders')) return;
        if (! $schema->hasTable('marketplace_order_items')) return;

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
    },
];
