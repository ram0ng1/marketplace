<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Preço da licença Estendida (opcional). Quando preenchido (> 0), o produto passa
 * a oferecer dois tiers: Regular (price) e Estendida (extended_price). O comprador
 * escolhe no produto; o preço cobrado sai de Product::priceForLicense(). Forma raw
 * para controlar precision/scale do decimal (§26).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'extended_price')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->decimal('extended_price', 10, 2)->nullable();
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_products', 'extended_price')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->dropColumn('extended_price'));
        }
    },
];
