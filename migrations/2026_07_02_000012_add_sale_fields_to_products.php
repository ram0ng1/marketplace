<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Promoção agendada: preço promocional (sale_price) com janela opcional
 * (sale_starts_at / sale_ends_at). Quando a promoção está ativa, Product::priceFor
 * devolve o sale_price — a fonte única do preço, então cart/order/Stripe seguem.
 * Só vale para produto de compra única (não-assinatura). Forma raw pelo decimal
 * (§26).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_products', 'sale_price')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->decimal('sale_price', 10, 2)->nullable());
        }
        if (! $schema->hasColumn('marketplace_products', 'sale_starts_at')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->dateTime('sale_starts_at')->nullable());
        }
        if (! $schema->hasColumn('marketplace_products', 'sale_ends_at')) {
            $schema->table('marketplace_products', fn (Blueprint $t) => $t->dateTime('sale_ends_at')->nullable());
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        foreach (['sale_price', 'sale_starts_at', 'sale_ends_at'] as $col) {
            if ($schema->hasColumn('marketplace_products', $col)) {
                $schema->table('marketplace_products', fn (Blueprint $t) => $t->dropColumn($col));
            }
        }
    },
];
