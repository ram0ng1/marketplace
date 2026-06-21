<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Tier/plano de assinatura. Um produto vira plano ao definir ações: concede o
 * grupo do Flarum (`grants_group_id`) E/OU dispara um webhook externo
 * (`plan_webhook_url`) nas transições de posse. As ações valem enquanto o
 * comprador tem posse ativa (compra única paga ou assinatura ativa); ao
 * perder a posse, o grupo é revogado e o webhook recebe o evento de
 * cancelamento. Ambos NULL = produto comum.
 */
return [
    'up' => function (Builder $schema) {
        $schema->table('marketplace_products', function (Blueprint $table) use ($schema) {
            if (! $schema->hasColumn('marketplace_products', 'grants_group_id')) {
                $table->unsignedInteger('grants_group_id')->nullable()->after('seller_id');
            }
            if (! $schema->hasColumn('marketplace_products', 'plan_webhook_url')) {
                $table->string('plan_webhook_url', 500)->nullable()->after('grants_group_id');
            }
        });
    },
    'down' => function (Builder $schema) {
        $schema->table('marketplace_products', function (Blueprint $table) use ($schema) {
            foreach (['grants_group_id', 'plan_webhook_url'] as $col) {
                if ($schema->hasColumn('marketplace_products', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    },
];
