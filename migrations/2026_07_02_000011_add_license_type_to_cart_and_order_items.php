<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * `license_type` ('extended' quando o comprador escolhe a licença estendida;
 * NULL = Regular) no item do carrinho e no item do pedido. Espelha o
 * `selected_cycle`: define a linha (regular × estendida são itens distintos) e
 * o preço cobrado. Raw Builder por alterar duas tabelas na mesma migração (§26).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_cart_items') && ! $schema->hasColumn('marketplace_cart_items', 'license_type')) {
            $schema->table('marketplace_cart_items', function (Blueprint $table) {
                $table->string('license_type', 20)->nullable();
            });
        }
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'license_type')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->string('license_type', 20)->nullable();
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_cart_items', 'license_type')) {
            $schema->table('marketplace_cart_items', fn (Blueprint $t) => $t->dropColumn('license_type'));
        }
        if ($schema->hasColumn('marketplace_order_items', 'license_type')) {
            $schema->table('marketplace_order_items', fn (Blueprint $t) => $t->dropColumn('license_type'));
        }
    },
];
