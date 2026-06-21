<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Marca a origem de cada versão digital (`manual` ou `github`) e guarda
 * o id do release do GitHub para tornar a reimportação idempotente.
 * Forma raw Builder com guards (§26).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_digital_versions') && ! $schema->hasColumn('marketplace_digital_versions', 'source')) {
            $schema->table('marketplace_digital_versions', function (Blueprint $table) {
                $table->string('source', 20)->default('manual')->after('changelog');
                $table->string('github_release_id', 40)->nullable()->after('source');
                $table->index(['product_id', 'github_release_id'], 'mp_dv_product_release_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_digital_versions') && $schema->hasColumn('marketplace_digital_versions', 'source')) {
            $schema->table('marketplace_digital_versions', function (Blueprint $table) {
                $table->dropIndex('mp_dv_product_release_idx');
                $table->dropColumn(['source', 'github_release_id']);
            });
        }
    },
];
