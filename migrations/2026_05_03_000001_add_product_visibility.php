<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'visibility')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->enum('visibility', ['public', 'private', 'unlisted'])
                    ->default('public')
                    ->after('active');
                $t->index(['visibility', 'active']);
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'visibility')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropIndex(['visibility', 'active']);
                $t->dropColumn('visibility');
            });
        }
    },
];
