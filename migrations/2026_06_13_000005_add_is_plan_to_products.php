<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Marca explícita de plano (tier). Antes, "ser plano" era inferido por ter
 * `grants_group_id`/`plan_webhook_url` — então um plano criado sem nenhuma ação
 * ficava invisível na aba Planos e ainda vazava para a loja como produto comum.
 * `is_plan` torna isso explícito: a aba Planos lista só `is_plan = true` e a
 * loja pública exclui esses produtos. Backfill marca como plano o que já tinha
 * ao menos uma ação configurada (sem facade DB no closure — usa o connection
 * do próprio schema builder).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'is_plan')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('is_plan')->default(false)->index()->after('plan_webhook_url');
            });
        }

        // Backfill: produtos com ação de plano já configurada viram is_plan.
        $schema->getConnection()
            ->table('marketplace_products')
            ->where(function ($w) {
                $w->whereNotNull('grants_group_id')
                    ->orWhere(function ($q) {
                        $q->whereNotNull('plan_webhook_url')->where('plan_webhook_url', '!=', '');
                    });
            })
            ->update(['is_plan' => true]);
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_products', 'is_plan')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('is_plan');
            });
        }
    },
];
