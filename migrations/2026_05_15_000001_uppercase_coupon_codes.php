<?php

use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();
        if (! $schema->hasTable('marketplace_coupons')) return;

        $table = $db->getTablePrefix() . 'marketplace_coupons';

        $db->statement("UPDATE {$table} SET code = UPPER(TRIM(code)) WHERE code <> UPPER(TRIM(code))");
    },
    'down' => function () {
    },
];
