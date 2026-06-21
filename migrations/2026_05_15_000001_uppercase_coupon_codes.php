<?php

use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Schema\Builder;

/**
 * Data migration (normalização de códigos de cupom para uppercase e trim). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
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
