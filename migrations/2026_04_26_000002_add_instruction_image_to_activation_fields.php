<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && ! $schema->hasColumn('marketplace_activation_fields', 'instruction_image_path')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->string('instruction_image_path', 500)->nullable()->after('allow_image');
            });
        }
    },

    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && $schema->hasColumn('marketplace_activation_fields', 'instruction_image_path')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->dropColumn('instruction_image_path');
            });
        }
    },
];
