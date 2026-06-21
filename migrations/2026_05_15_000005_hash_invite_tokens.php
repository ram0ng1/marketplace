<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Data migration (rehash de tokens de convite para SHA256 e geração de preview). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;

        if (! $schema->hasColumn('marketplace_product_invites', 'token_hash')) {
            $schema->table('marketplace_product_invites', function (Blueprint $t) {
                $t->char('token_hash', 64)->nullable()->after('token');
                $t->string('preview', 24)->nullable()->after('token_hash');
            });

            $conn = $schema->getConnection();
            $conn->table('marketplace_product_invites')
                ->whereNull('token_hash')
                ->whereNotNull('token')
                ->orderBy('id')
                ->each(function ($row) use ($conn) {
                    $plain = (string) $row->token;
                    if ($plain === '') return;
                    $conn->table('marketplace_product_invites')
                        ->where('id', $row->id)
                        ->update([
                            'token_hash' => hash('sha256', $plain),
                            'preview'    => strlen($plain) >= 10
                                ? substr($plain, 0, 6) . '…' . substr($plain, -4)
                                : $plain,
                        ]);
                });
        }

        try {
            $conn   = $schema->getConnection();
            $prefix = $conn->getTablePrefix();
            $sm     = $conn->getDoctrineSchemaManager();
            $idx    = $sm->listTableIndexes($prefix . 'marketplace_product_invites');
            $has    = false;
            foreach ($idx as $i) {
                if (str_contains(strtolower($i->getName()), 'token_hash')) { $has = true; break; }
            }
            if (! $has) {
                $schema->table('marketplace_product_invites', function (Blueprint $t) {
                    $t->index('token_hash');
                });
            }
        } catch (\Throwable) {
            try {
                $schema->table('marketplace_product_invites', function (Blueprint $t) {
                    $t->index('token_hash');
                });
            } catch (\Throwable) { /* já existe */ }
        }

        if ($schema->hasColumn('marketplace_product_invites', 'token')) {
            $schema->table('marketplace_product_invites', function (Blueprint $t) {
                $t->dropColumn('token');
            });
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;
        if (! $schema->hasColumn('marketplace_product_invites', 'token')) {
            $schema->table('marketplace_product_invites', function (Blueprint $t) {
                $t->string('token', 100)->nullable();
            });
        }
        if ($schema->hasColumn('marketplace_product_invites', 'token_hash')) {
            $schema->table('marketplace_product_invites', function (Blueprint $t) {
                try { $t->dropIndex(['token_hash']); } catch (\Throwable) {}
                $t->dropColumn('token_hash');
            });
        }
        if ($schema->hasColumn('marketplace_product_invites', 'preview')) {
            $schema->table('marketplace_product_invites', function (Blueprint $t) {
                $t->dropColumn('preview');
            });
        }
    },
];
