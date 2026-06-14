<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Fase 3 das automações de plano. Adiciona quatro colunas a marketplace_products:
 *
 * - plan_group_ids: lista (JSON) de grupos do Flarum que o plano concede, além
 *   do legado `grants_group_id` (single). O motor de planos une os dois. Nullable.
 * - plan_webhook_secret: segredo de assinatura HMAC do webhook DE SAÍDA. Quando
 *   preenchido, cada POST leva o header X-Marketplace-Signature com
 *   sha256=HMAC(corpo, segredo). É controlado pelo admin para o endpoint DELE —
 *   texto puro aceitável; nunca exposto via serializeToForum nem logado. Nullable.
 * - plan_webhook_events: allowlist (JSON) de eventos que disparam o webhook
 *   (activated, cancelled, renewed, payment_failed, expiring_soon). Vazio/NULL =
 *   dispara todos (compatibilidade). Nullable.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'plan_group_ids')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->text('plan_group_ids')->nullable()->after('grants_group_id');
            });
        }
        if (! $schema->hasColumn('marketplace_products', 'plan_webhook_secret')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('plan_webhook_secret', 120)->nullable()->after('plan_webhook_url');
            });
        }
        if (! $schema->hasColumn('marketplace_products', 'plan_webhook_events')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->text('plan_webhook_events')->nullable()->after('plan_webhook_secret');
            });
        }
    },
    'down' => function (Builder $schema) {
        foreach (['plan_group_ids', 'plan_webhook_secret', 'plan_webhook_events'] as $column) {
            if ($schema->hasColumn('marketplace_products', $column)) {
                $schema->table('marketplace_products', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }
    },
];
