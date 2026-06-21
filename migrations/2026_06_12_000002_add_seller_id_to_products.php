<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Dono do produto no marketplace multivendedor. `seller_id NULL` = produto
 * do admin/legado (comportamento 100% inalterado). Forma raw Builder com
 * guards de idempotência (§26), espelhando add_course_id_to_products.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'seller_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->unsignedInteger('seller_id')->nullable()->after('category_id');
                $table->index('seller_id', 'mp_products_seller_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'seller_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropIndex('mp_products_seller_idx');
                $table->dropColumn('seller_id');
            });
        }
    },
];
