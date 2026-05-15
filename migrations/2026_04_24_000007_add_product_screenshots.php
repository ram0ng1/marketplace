<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna JSON `screenshots` em marketplace_products.
 * Armazena um array de filenames relativos a public/assets/marketplace/.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')
            && ! $schema->hasColumn('marketplace_products', 'screenshots')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->json('screenshots')->nullable()->after('image');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_products', 'screenshots')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('screenshots');
            });
        }
    },
];
