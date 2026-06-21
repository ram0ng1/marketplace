<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Verificação da LOJA (selo da loja), independente da verificação de CONTA da
 * extensão ramon/verified. Admin-controlled: o admin marca a loja como
 * verificada na aba Vendedores. São duas verificações distintas que aparecem
 * no perfil do vendedor.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_sellers', 'verified')) {
            $schema->table('marketplace_sellers', function (Blueprint $table) {
                $table->boolean('verified')->default(false)->after('status');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_sellers', 'verified')) {
            $schema->table('marketplace_sellers', function (Blueprint $table) {
                $table->dropColumn('verified');
            });
        }
    },
];
