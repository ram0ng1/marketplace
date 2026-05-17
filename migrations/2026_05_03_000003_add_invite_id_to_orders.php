<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_orders') && ! $schema->hasColumn('marketplace_orders', 'invite_id')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->unsignedInteger('invite_id')->nullable()->after('coupon_code');
                $t->index('invite_id');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_orders') && $schema->hasColumn('marketplace_orders', 'invite_id')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->dropIndex(['invite_id']);
                $t->dropColumn('invite_id');
            });
        }
    },
];
