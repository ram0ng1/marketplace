<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if ($schema->hasColumn('marketplace_coupons', 'pending_reservations')) return;
        $schema->table('marketplace_coupons', function (Blueprint $table) {
            $table->unsignedInteger('pending_reservations')->default(0)->after('times_redeemed');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if (! $schema->hasColumn('marketplace_coupons', 'pending_reservations')) return;
        $schema->table('marketplace_coupons', function (Blueprint $table) {
            $table->dropColumn('pending_reservations');
        });
    },
];
