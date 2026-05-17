<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;
        $schema->table('marketplace_product_invites', function (Blueprint $t) {
            $t->boolean('comp')->default(false)->after('used_count');
            $t->unsignedSmallInteger('trial_days')->default(0)->after('comp');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;
        $schema->table('marketplace_product_invites', function (Blueprint $t) {
            $t->dropColumn(['comp', 'trial_days']);
        });
    },
];
