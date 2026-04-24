<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'stripe_product_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('stripe_product_id', 120)->nullable()->after('stripe_price_id');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'stripe_product_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('stripe_product_id');
            });
        }
    },
];
