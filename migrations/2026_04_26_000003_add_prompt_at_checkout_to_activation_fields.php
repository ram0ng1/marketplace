<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && ! $schema->hasColumn('marketplace_activation_fields', 'prompt_at_checkout')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->boolean('prompt_at_checkout')->default(false)->after('required');
            });
        }
    },

    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && $schema->hasColumn('marketplace_activation_fields', 'prompt_at_checkout')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->dropColumn('prompt_at_checkout');
            });
        }
    },
];
