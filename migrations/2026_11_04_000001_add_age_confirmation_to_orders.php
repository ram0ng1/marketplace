<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Prova da declaração de maioridade (18+) feita no checkout: data/hora e IP
 * de quem marcou a caixa. Colunas nulas para pedidos anteriores. Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_orders', 'age_confirmed_at')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->timestamp('age_confirmed_at')->nullable();
                $t->string('age_confirmed_ip', 45)->nullable();
            });
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        if ($schema->hasColumn('marketplace_orders', 'age_confirmed_at')) {
            $schema->table('marketplace_orders', fn (Blueprint $t) => $t->dropColumn(['age_confirmed_at', 'age_confirmed_ip']));
        }
    },
];
