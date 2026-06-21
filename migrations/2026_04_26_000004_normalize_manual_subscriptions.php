<?php

use Illuminate\Database\Schema\Builder;

/**
 * Data migration (normalização de status e user_id em assinaturas manuais a partir de ativações/ordens). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();
        if (! $schema->hasTable('marketplace_subscriptions')) return;
        if (! $schema->hasTable('marketplace_order_activations')) return;
        if (! $schema->hasTable('marketplace_orders')) return;

        $prefix = $db->getTablePrefix();
        $subs   = $prefix . 'marketplace_subscriptions';
        $acts   = $prefix . 'marketplace_order_activations';
        $orders = $prefix . 'marketplace_orders';

        $db->statement(
            "UPDATE {$subs} SET status = 'active' "
            . "WHERE status = 'incomplete' "
            . "AND EXISTS (SELECT 1 FROM {$acts} "
            . "WHERE {$acts}.order_id = {$subs}.order_id AND {$acts}.status = 'activated')"
        );

        $db->statement(
            "UPDATE {$subs} SET user_id = ("
            . "SELECT user_id FROM {$orders} WHERE {$orders}.id = {$subs}.order_id"
            . ") "
            . "WHERE user_id IS NULL "
            . "AND EXISTS (SELECT 1 FROM {$orders} "
            . "WHERE {$orders}.id = {$subs}.order_id AND {$orders}.user_id IS NOT NULL)"
        );
    },

    'down' => function (Builder $schema) {
    },
];
