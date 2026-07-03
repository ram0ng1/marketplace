<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Escopo de vendedor para cupons (F multivendedor). Adiciona `seller_id` em
 * marketplace_coupons (NULL = cupom da plataforma, comportamento legado) e o
 * snapshot `coupon_seller_id` em marketplace_orders — quem, no split, absorve o
 * desconto daquele pedido.
 *
 * Forma raw Builder por §26: a migração toca duas tabelas correlatas de forma
 * idempotente (checagem explícita de coluna), padrão que os helpers de uma
 * tabela por chamada não expressam.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_coupons') && ! $schema->hasColumn('marketplace_coupons', 'seller_id')) {
            $schema->table('marketplace_coupons', function (Blueprint $t) {
                $t->integer('seller_id')->unsigned()->nullable()->after('id');
                $t->index('seller_id');
            });
        }
        if ($schema->hasTable('marketplace_orders') && ! $schema->hasColumn('marketplace_orders', 'coupon_seller_id')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->integer('coupon_seller_id')->unsigned()->nullable()->after('discount_total');
                $t->index('coupon_seller_id');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_coupons') && $schema->hasColumn('marketplace_coupons', 'seller_id')) {
            $schema->table('marketplace_coupons', function (Blueprint $t) {
                $t->dropIndex(['seller_id']);
                $t->dropColumn('seller_id');
            });
        }
        if ($schema->hasTable('marketplace_orders') && $schema->hasColumn('marketplace_orders', 'coupon_seller_id')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->dropIndex(['coupon_seller_id']);
                $t->dropColumn('coupon_seller_id');
            });
        }
    },
];
