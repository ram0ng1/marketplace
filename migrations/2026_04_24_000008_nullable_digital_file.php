<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Torna file_path NULLABLE em marketplace_digital_products para que seja
 * possível salvar version/changelog/download_limit antes de fazer upload
 * do arquivo (fluxo típico: admin define a versão 1.0.0 e depois sobe o
 * ZIP correspondente).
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
