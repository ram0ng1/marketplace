<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Expiração agendada do OrderItem (one-time).
 *
 * Subscriptions já têm `current_period_end` pra controlar fim de ciclo.
 * One-time licenças historicamente são vitalícias — `expires_at` permite
 * o caso novo de "trial em produto privado one-time": Order $0 entrega a
 * licença mas o SyncLicensesCommand revoga após `expires_at`.
 *
 * Default NULL: orders normais (compra paga) não usam essa coluna; só
 * trials/grants temporários preenchem.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->timestamp('expires_at')->nullable()->after('license_revoked_at');
            // Index pro cron que escaneia pra revogar — só linhas com
            // expires_at preenchido + license ainda ativa.
            $t->index(['expires_at', 'license_revoked_at'], 'idx_oi_expires');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->dropIndex('idx_oi_expires');
            $t->dropColumn('expires_at');
        });
    },
];
