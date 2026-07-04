<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Um plano (tier) pode conceder "bump premium": enquanto o comprador tiver o
 * plano ativo, ele sobe anúncios com o intervalo menor (premium). Complementa o
 * grupo premium global das settings. Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'plan_premium_bump')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->boolean('plan_premium_bump')->default(false);
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'plan_premium_bump')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropColumn('plan_premium_bump');
            });
        }
    },
];
