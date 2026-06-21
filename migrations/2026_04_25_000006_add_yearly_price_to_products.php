<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona price_yearly/stripe_price_id_yearly em marketplace_products e
 * selected_cycle em marketplace_cart_items/marketplace_order_items. Forma raw Builder usada por §26 — a migração
 * altera várias tabelas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')) {
            $schema->table('marketplace_products', function (Blueprint $t) use ($schema) {
                if (! $schema->hasColumn('marketplace_products', 'price_yearly')) {
                    $t->decimal('price_yearly', 10, 2)->nullable()->after('price');
                }
                if (! $schema->hasColumn('marketplace_products', 'stripe_price_id_yearly')) {
                    $t->string('stripe_price_id_yearly', 255)->nullable()->after('stripe_price_id');
                }
            });
        }
        if ($schema->hasTable('marketplace_cart_items')) {
            $schema->table('marketplace_cart_items', function (Blueprint $t) use ($schema) {
                if (! $schema->hasColumn('marketplace_cart_items', 'selected_cycle')) {
                    $t->string('selected_cycle', 16)->nullable()->after('quantity');
                }
            });
        }
        if ($schema->hasTable('marketplace_order_items')) {
            $schema->table('marketplace_order_items', function (Blueprint $t) use ($schema) {
                if (! $schema->hasColumn('marketplace_order_items', 'selected_cycle')) {
                    $t->string('selected_cycle', 16)->nullable()->after('quantity');
                }
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')) {
            $schema->table('marketplace_products', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_products', 'price_yearly')) {
                    $t->dropColumn('price_yearly');
                }
                if ($schema->hasColumn('marketplace_products', 'stripe_price_id_yearly')) {
                    $t->dropColumn('stripe_price_id_yearly');
                }
            });
        }
        if ($schema->hasTable('marketplace_cart_items')) {
            $schema->table('marketplace_cart_items', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_cart_items', 'selected_cycle')) {
                    $t->dropColumn('selected_cycle');
                }
            });
        }
        if ($schema->hasTable('marketplace_order_items')) {
            $schema->table('marketplace_order_items', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_order_items', 'selected_cycle')) {
                    $t->dropColumn('selected_cycle');
                }
            });
        }
    },
];
