<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Imagem de instrução por field-template.
 *
 * O admin anexa uma imagem (PNG/GIF/JPG/WEBP) que serve como manual visual
 * para o cliente entender melhor cada campo da ativação. A imagem fica
 * vinculada ao field (template do produto), não ao valor por pedido.
 */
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
