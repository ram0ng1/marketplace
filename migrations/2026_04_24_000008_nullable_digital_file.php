<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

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
