<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Visibilidade de produto para a feature "Extensão Privada".
 *
 *   - public  : default; aparece na loja, qualquer um vê / compra.
 *   - private : oculto da loja e do detalhe público (404 sem grant).
 *               Acesso é dado por invite link OU grant direto do admin,
 *               que materializa um Order com payment_method='grant'.
 *
 * O enum aceita 'unlisted' já desde agora (hidden da listagem mas link
 * direto funciona) — sem implementação ainda; reservado pra fase 2.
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
