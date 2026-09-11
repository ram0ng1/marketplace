<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Toggle da promoção agendada. `Product::isOnSale()` passa a exigir
 * `sale_active` ligado além de preço + janela; o comando agendado
 * (marketplace:expire-sales) e a listagem do admin desligam o toggle quando
 * `sale_ends_at` passa. Backfill: produtos que já tinham sale_price entram
 * ligados, preservando o comportamento anterior.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_products', 'sale_active')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->boolean('sale_active')->default(false)->after('sale_price'));
            $schema->getConnection()->table('marketplace_products')
                ->whereNotNull('sale_price')
                ->update(['sale_active' => true]);
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if ($schema->hasColumn('marketplace_products', 'sale_active')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->dropColumn('sale_active'));
        }
    },
];
