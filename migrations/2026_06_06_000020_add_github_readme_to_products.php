<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Guarda o README.md bruto puxado do GitHub (renderizado sob demanda
 * para HTML seguro) e quando foi buscado. Forma raw Builder com guards
 * (§26).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'github_readme')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->mediumText('github_readme')->nullable()->after('github_permission');
                $table->timestamp('github_readme_fetched_at')->nullable()->after('github_readme');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'github_readme')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn(['github_readme', 'github_readme_fetched_at']);
            });
        }
    },
];
