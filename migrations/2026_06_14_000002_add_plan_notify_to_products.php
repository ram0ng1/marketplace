<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Toggle por-plano que liga o aviso ao assinante (in-app + e-mail) quando ele
 * ganha ou perde o plano. Desligado por padrão (0): o plano só notifica quando o
 * admin opta por isso, preservando o comportamento atual de planos existentes.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'plan_notify')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('plan_notify')->default(false)->after('plan_webhook_url');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_products', 'plan_notify')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('plan_notify');
            });
        }
    },
];
