<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna is_saas em marketplace_products com índice associado. Forma raw Builder usada por §26 — a migração
 * combina ADD COLUMN com índice
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'is_saas')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->boolean('is_saas')->default(false)->after('is_open_source');
                $t->index('is_saas');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'is_saas')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropIndex(['is_saas']);
                $t->dropColumn('is_saas');
            });
        }
    },
];
