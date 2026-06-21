<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Altera tipo de coluna existente (torna file_path nullable em marketplace_digital_products).
 * Forma raw Builder usada por §26 — `Flarum\Database\Migration::addColumns` adiciona colunas,
 * mas não suporta `$table->...->change()`; mudanças de tipo precisam da
 * closure crua.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_digital_products')) {
            $schema->table('marketplace_digital_products', function (Blueprint $table) {
                $table->string('file_path', 255)->nullable()->change();
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_digital_products')) {
            $schema->table('marketplace_digital_products', function (Blueprint $table) {
                $table->string('file_path', 255)->nullable(false)->change();
            });
        }
    },
];
