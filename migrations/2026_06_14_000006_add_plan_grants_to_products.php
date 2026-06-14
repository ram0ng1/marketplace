<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Concessão de produtos por plano. Enquanto o plano (produto) está ativo na
 * posse do comprador, ele acessa estes produtos como se fosse dono (download,
 * curso, etc.) — igual a um pacote. Adiciona a marketplace_products:
 *
 * - plan_grants_product_ids: lista (JSON) de ids de produtos concedidos pelo
 *   plano. Nullable; o motor de posse une com os produtos do bundle abaixo.
 * - plan_grants_bundle_id: id de um bundle cujos produtos também são concedidos.
 *   Nullable.
 *
 * O acesso é sempre computado da posse vigente do plano — não há linha de
 * concessão persistida; perder o plano remove o acesso automaticamente.
 *
 * Idempotente (§26): cada coluna é checada antes de criar; down só remove o que
 * existe.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'plan_grants_product_ids')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->text('plan_grants_product_ids')->nullable()->after('plan_welcome_dm');
            });
        }
        if (! $schema->hasColumn('marketplace_products', 'plan_grants_bundle_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->integer('plan_grants_bundle_id')->nullable()->after('plan_grants_product_ids');
            });
        }
    },
    'down' => function (Builder $schema) {
        foreach (['plan_grants_product_ids', 'plan_grants_bundle_id'] as $column) {
            if ($schema->hasColumn('marketplace_products', $column)) {
                $schema->table('marketplace_products', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }
    },
];
