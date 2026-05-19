<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna enum visibility em marketplace_products com índice
 * composto (visibility, active). Forma raw Builder usada por §26 — a migração
 * combina ADD COLUMN com índice
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'visibility')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->enum('visibility', ['public', 'private', 'unlisted'])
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
