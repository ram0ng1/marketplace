<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Substitui o storage plaintext do `token` do PackageToken por um hash
 * SHA-256. Tokens viajam pra fora (configs Composer, .env de clientes) —
 * armazenar plaintext aqui significa que vazamento de DB compromete tudo.
 *
 * - Adiciona coluna `token_hash CHAR(64)` (sha256 hex).
 * - Backfill: hash dos tokens já existentes — clientes que já têm o token
 *   plaintext continuam autenticando porque o ComposerAuth passa a comparar
 *   por hash a partir desta versão.
 * - Apaga a coluna `token` (não precisamos do plaintext, ninguém recupera
 *   uma chave via lookup — só lookup-by-hash).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_tokens')) return;

        if (! $schema->hasColumn('marketplace_tokens', 'token_hash')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->char('token_hash', 64)->nullable()->after('token');
                // Preview pra UI ("mp_abcd…wxyz") — não dá pra reconstruir
                // a partir do hash. Salvamos no momento de criar o token.
                $t->string('preview', 24)->nullable()->after('token_hash');
            });

            // Backfill — hashes os tokens já existentes. SHA-256 hex = 64 chars.
            // Aproveita pra montar o preview a partir do plaintext atual.
            DB::table('marketplace_tokens')
                ->whereNull('token_hash')
                ->orderBy('id')
                ->each(function ($row) {
                    $plain = (string) $row->token;
                    DB::table('marketplace_tokens')
                        ->where('id', $row->id)
                        ->update([
                            'token_hash' => hash('sha256', $plain),
                            'preview'    => strlen($plain) >= 10
                                ? substr($plain, 0, 6) . '…' . substr($plain, -4)
                                : $plain,
                        ]);
                });

            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->index('token_hash');
            });
        }

        // Remove o plaintext — não é mais lido.
        if ($schema->hasColumn('marketplace_tokens', 'token')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->dropColumn('token');
            });
        }
    },
    'down' => function (Builder $schema) {
        // Não dá pra recuperar plaintext do hash — down ressuscita coluna vazia.
        if ($schema->hasTable('marketplace_tokens') && ! $schema->hasColumn('marketplace_tokens', 'token')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->string('token', 80)->nullable();
            });
        }
        if ($schema->hasTable('marketplace_tokens') && $schema->hasColumn('marketplace_tokens', 'token_hash')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->dropIndex(['token_hash']);
                $t->dropColumn('token_hash');
            });
        }
    },
];
