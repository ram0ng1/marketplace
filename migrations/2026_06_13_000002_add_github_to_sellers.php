<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Conexão GitHub POR-VENDEDOR: cada vendedor conecta a própria conta (OAuth) e
 * importa releases dos SEUS repositórios. `github_token` é o access token
 * cifrado em repouso (§49, via TokenCipher); `github_login` é o usuário GitHub
 * conectado (exibição). Forma raw Builder com guards de idempotência (§26).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_sellers')) {
            return;
        }
        $schema->table('marketplace_sellers', function (Blueprint $table) use ($schema) {
            if (! $schema->hasColumn('marketplace_sellers', 'github_token')) {
                $table->text('github_token')->nullable();
            }
            if (! $schema->hasColumn('marketplace_sellers', 'github_login')) {
                $table->string('github_login')->nullable();
            }
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_sellers')) {
            return;
        }
        $schema->table('marketplace_sellers', function (Blueprint $table) use ($schema) {
            foreach (['github_token', 'github_login'] as $col) {
                if ($schema->hasColumn('marketplace_sellers', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    },
];
