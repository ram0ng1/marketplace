<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna `visibility` em marketplace_products com índice composto
 * (visibility, active). Forma raw Builder usada por §26 — combina ADD COLUMN
 * com índice atomicamente, padrão que `Flarum\Database\Migration` helpers
 * não expressam.
 *
 * `visibility` é VARCHAR(20), não ENUM — o ENUM nativo só é portátil em
 * MySQL/MariaDB; em PostgreSQL/SQLite o Laravel degrada para VARCHAR
 * com/sem CHECK inconsistente. Os valores permitidos
 * (`public|private|unlisted`) são impostos na camada de aplicação.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'visibility')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->string('visibility', 20)
                    ->default('public')
                    ->after('active');
                $t->index(['visibility', 'active']);
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'visibility')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropIndex(['visibility', 'active']);
                $t->dropColumn('visibility');
            });
        }
    },
];
