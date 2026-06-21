<?php

use Illuminate\Database\Schema\Builder;

/**
 * Data migration (reconciliação do contador times_redeemed a partir das redemptions reais). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if (! $schema->hasTable('marketplace_coupon_redemptions')) return;

        $db     = $schema->getConnection();
        $prefix = $db->getTablePrefix();
        $cTable = $prefix . 'marketplace_coupons';
        $rTable = $prefix . 'marketplace_coupon_redemptions';

        $db->statement(
            "UPDATE {$cTable} SET times_redeemed = COALESCE("
            . "(SELECT COUNT(*) FROM {$rTable} "
            . "WHERE {$rTable}.coupon_id = {$cTable}.id)"
            . ", 0)"
        );
    },
    'down' => function () {
    },
];
