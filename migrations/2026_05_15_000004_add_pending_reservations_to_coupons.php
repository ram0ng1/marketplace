<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Coupon checkout-time reservation (CLAUDE.md §38.4 / F-013/F-006).
 *
 * Antes: `recordRedemption` rodava só no webhook complete; durante a
 * janela entre checkout-create e webhook-deliver, N checkouts paralelos
 * passavam `max_redemptions=1` (todos eram aceitos, todos consumiam
 * o desconto). Race detectada via log warning, mas SEM bloqueio.
 *
 * Depois: `CreateCheckoutController` faz atomic `pending_reservations++`
 * (com cap `times_redeemed + pending_reservations < max_redemptions`).
 * Webhook complete: pending--, times_redeemed++. Webhook failed/expired:
 * pending--. Cron de cleanup: pending row > 30min = drop.
 *
 * Idempotente: `hasColumn` guard + default 0. Rollback dropa a coluna.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if ($schema->hasColumn('marketplace_coupons', 'pending_reservations')) return;
        $schema->table('marketplace_coupons', function (Blueprint $table) {
            $table->unsignedInteger('pending_reservations')->default(0)->after('times_redeemed');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if (! $schema->hasColumn('marketplace_coupons', 'pending_reservations')) return;
        $schema->table('marketplace_coupons', function (Blueprint $table) {
            $table->dropColumn('pending_reservations');
        });
    },
];
