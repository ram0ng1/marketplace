<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Liga um produto digital a um livro (estande). O produto continua `digital`
 * para reusar o download seguro; `book_id` é só o discriminador do estande e
 * o link para os metadados. Forma raw Builder com guards de idempotência
 * (§26), espelhando add_course_id_to_products.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'book_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->integer('book_id')->unsigned()->nullable()->after('course_id');
                $table->index('book_id', 'mp_products_book_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'book_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropIndex('mp_products_book_idx');
                $table->dropColumn('book_id');
            });
        }
    },
];
