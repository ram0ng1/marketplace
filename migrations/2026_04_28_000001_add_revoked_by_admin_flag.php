<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Diferencia revogação manual do admin (definitiva, bloqueia regenerate
 * pelo cliente) de revogações automáticas (vencimento, falha de cobrança,
 * etc — cliente pode tentar regenerar quando regularizar).
 *
 * Quando admin clica "Revogar" em RevokeLicenseController, marca true.
 * Quando "Reativar", marca false. RegenerateLicenseController recusa
 * com error=admin_revoked se true.
 */
return [
    'up' => function (Builder $schema) {
        foreach (['marketplace_subscriptions', 'marketplace_order_items'] as $table) {
            $schema->table($table, function (Blueprint $t) {
                $t->boolean('revoked_by_admin')->default(false)->after('license_revoked_at');
            });
        }
    },

    'down' => function (Builder $schema) {
        foreach (['marketplace_subscriptions', 'marketplace_order_items'] as $table) {
            $schema->table($table, function (Blueprint $t) {
                $t->dropColumn('revoked_by_admin');
            });
        }
    },
];
