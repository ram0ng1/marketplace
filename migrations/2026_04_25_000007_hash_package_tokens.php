<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Wrapper portátil sobre `$schema->hasIndex()` (Laravel 11+).
 *
 * Histórico: a versão anterior chamava `Connection::getDoctrineSchemaManager()`,
 * que foi removida no Laravel 11 (Flarum 2.x usa Laravel 13); o fallback
 * `SHOW INDEX FROM` é MySQL-only e quebrava em PostgreSQL/SQLite.
 * `hasIndex()` resolve em todos os três drivers suportados pelo Flarum 2.
 */
$indexExists = fn (Builder $schema, string $table, string $indexName): bool =>
    $schema->hasIndex($table, $indexName);

/**
 * Data migration (rehash de tokens de pacotes para SHA256 e geração de preview). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) use ($indexExists) {
        if (! $schema->hasTable('marketplace_tokens')) return;

        if (! $schema->hasColumn('marketplace_tokens', 'token_hash')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->char('token_hash', 64)->nullable()->after('token');
                $t->string('preview', 24)->nullable()->after('token_hash');
            });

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

        if (! $indexExists($schema, 'marketplace_tokens', 'marketplace_tokens_token_hash_index')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->index('token_hash');
            });
        }

        if ($schema->hasColumn('marketplace_tokens', 'token')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->dropColumn('token');
            });
        }
    },
    'down' => function (Builder $schema) use ($indexExists) {
        if (! $schema->hasTable('marketplace_tokens')) return;

        if (! $schema->hasColumn('marketplace_tokens', 'token')) {
            $schema->table('marketplace_tokens', function (Blueprint $t) {
                $t->string('token', 80)->nullable();
            });
        }
        if ($schema->hasColumn('marketplace_tokens', 'token_hash')) {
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
