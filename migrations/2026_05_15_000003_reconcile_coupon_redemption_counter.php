<?php

use Illuminate\Database\Schema\Builder;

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
