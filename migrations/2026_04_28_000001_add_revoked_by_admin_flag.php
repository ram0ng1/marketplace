<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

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
