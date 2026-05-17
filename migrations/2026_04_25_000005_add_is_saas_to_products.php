<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'is_saas')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->boolean('is_saas')->default(false)->after('is_open_source');
                $t->index('is_saas');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'is_saas')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropIndex(['is_saas']);
                $t->dropColumn('is_saas');
            });
        }
    },
];
