<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice composto `(user_id, payment_status)` em `marketplace_orders`.
 *
 * Padrão lido em CouponService, ListMySubscriptions::reconcile,
 * ListMyPackagesController, GDPR export e ListPackagesAdminController:
 * `Order::where('user_id', $u)->where('payment_status', 'paid')`.
 * Os índices single-column antes desta migration faziam MySQL escolher
 * só um — agora o planner usa o composto e elimina table scan.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->index(['user_id', 'payment_status'], 'mp_orders_user_paid_idx');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->dropIndex('mp_orders_user_paid_idx');
        });
    },
];
