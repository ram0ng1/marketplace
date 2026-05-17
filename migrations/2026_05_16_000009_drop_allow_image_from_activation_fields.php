<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Remove `allow_image` de `marketplace_activation_fields`.
 *
 * Coluna era legacy — declarada no fillable do model + cast bool, mas
 * nenhum consumidor (UI admin, validador, render do checkout) lê.
 * Mantê-la documentada como "(legacy, unused by the current UI)"
 * é o padrão "acknowledged no-op" recusado pelo §31.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_activation_fields')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_activation_fields', 'allow_image')) {
            return;
        }
        $schema->table('marketplace_activation_fields', function (Blueprint $table) {
            $table->dropColumn('allow_image');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_activation_fields')) {
            return;
        }
        if ($schema->hasColumn('marketplace_activation_fields', 'allow_image')) {
            return;
        }
        $schema->table('marketplace_activation_fields', function (Blueprint $table) {
            $table->boolean('allow_image')->default(false);
        });
    },
];
