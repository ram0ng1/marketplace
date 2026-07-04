<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Escrow do repasse: `release_at` é o instante a partir do qual um payout retido
 * pode ser liberado (paid_at do pedido + janela de reembolso). Enquanto está no
 * futuro, o Transfer não é criado — o dinheiro fica na conta plataforma e um
 * reembolso na janela nunca vira clawback de Transfer (que geraria saldo
 * negativo em conta Connect no Brasil). NULL = elegível já (escrow desligado ou
 * repasse legado). O índice composto serve à varredura horária do
 * ReleaseHeldPayoutsCommand.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_payouts')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_payouts', 'release_at')) {
            $schema->table('marketplace_payouts', function (Blueprint $table) {
                $table->dateTime('release_at')->nullable()->after('status');
                $table->index(['status', 'release_at'], 'mp_payouts_status_release_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_payouts') && $schema->hasColumn('marketplace_payouts', 'release_at')) {
            $schema->table('marketplace_payouts', function (Blueprint $table) {
                $table->dropIndex('mp_payouts_status_release_idx');
                $table->dropColumn('release_at');
            });
        }
    },
];
