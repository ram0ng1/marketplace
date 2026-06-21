<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Liga um produto vendável a um curso. A posse desse produto (digital ou
 * service) libera o acesso ao curso, mantendo o conteúdo do curso
 * desacoplado do catálogo de produtos. Forma raw Builder com guards de
 * idempotência (§26).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'course_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->integer('course_id')->unsigned()->nullable()->after('package_name');
                $table->index('course_id', 'mp_products_course_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'course_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropIndex('mp_products_course_idx');
                $table->dropColumn('course_id');
            });
        }
    },
];
