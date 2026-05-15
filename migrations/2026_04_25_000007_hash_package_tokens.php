<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

$indexExists = function (Builder $schema, string $table, string $indexName): bool {
    // `SHOW INDEX` é MySQL-only — quebra PostgreSQL/SQLite. Usa o
    // Doctrine SchemaManager (vem com Laravel/Flarum) que é portável.
    try {
        $conn   = $schema->getConnection();
        $prefix = $conn->getTablePrefix();
        $sm     = $conn->getDoctrineSchemaManager();
        $indexes = $sm->listTableIndexes($prefix . $table);
        // Doctrine retorna nomes lowercase em alguns backends.
        $name = strtolower($indexName);
        foreach ($indexes as $idx) {
            if (strtolower($idx->getName()) === $name) return true;
        }
        return false;
    } catch (\Throwable) {
        // Doctrine pode não estar disponível em ambientes minimal — cai
        // pra um lookup MySQL-only com try/catch silencioso (worst case
        // o `create index` abaixo falha por já existir, que é benigno).
        try {
            $prefixed = $schema->getConnection()->getTablePrefix() . $table;
            $rows = $schema->getConnection()->select(
                "SHOW INDEX FROM `{$prefixed}` WHERE Key_name = ?",
                [$indexName]
            );
            return ! empty($rows);
        } catch (\Throwable) {
            return false;
        }
    }
};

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
    'up' => function (Builder $schema) use ($indexExists) {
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
            // Usa $schema->getConnection() em vez do facade DB porque o
            // facade não está vinculado em todos contextos de migração do Flarum.
            $connection = $schema->getConnection();
            $connection->table('marketplace_tokens')
                ->whereNull('token_hash')
                ->orderBy('id')
                ->each(function ($row) use ($connection) {
                    $plain = (string) $row->token;
                    $connection->table('marketplace_tokens')
                        ->where('id', $row->id)
                        ->update([
                            'token_hash' => hash('sha256', $plain),
                            'preview'    => strlen($plain) >= 10
                                ? substr($plain, 0, 6) . '…' . substr($plain, -4)
                                : $plain,
                        ]);
                });
        }

        // Cria o index fora do bloco de criação da coluna: instâncias antigas
        // adicionaram a coluna sem o índice e re-rodar não chegava aqui.
        if (! $indexExists($schema, 'marketplace_tokens', 'marketplace_tokens_token_hash_index')) {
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
    'down' => function (Builder $schema) use ($indexExists) {
        if (! $schema->hasTable('marketplace_tokens')) return;

        // Não dá pra recuperar plaintext do hash — down ressuscita coluna vazia.
        if (! $schema->hasColumn('marketplace_tokens', 'token')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->string('token', 80)->nullable();
            });
        }
        if ($schema->hasColumn('marketplace_tokens', 'token_hash')) {
            // Index pode não existir se o up rodou numa versão antiga que só
            // criava a coluna — drop incondicional quebra o uninstall.
            if ($indexExists($schema, 'marketplace_tokens', 'marketplace_tokens_token_hash_index')) {
                $schema->table('marketplace_tokens', function (Blueprint $t) {
                    $t->dropIndex(['token_hash']);
                });
            }
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->dropColumn('token_hash');
            });
        }
    },
];
