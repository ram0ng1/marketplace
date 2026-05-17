<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->timestamp('expires_at')->nullable()->after('license_revoked_at');
            $t->index(['expires_at', 'license_revoked_at'], 'idx_oi_expires');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->dropIndex('idx_oi_expires');
            $t->dropColumn('expires_at');
        });
    },
];
