<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Índice em marketplace_products.github_repo. O webhook do GitHub (rota isenta de
 * CSRF, não autenticada) resolve os produtos por `where('github_repo', $repo)` a
 * cada entrega; sem índice isso é full scan em toda a tabela de produtos — o que,
 * sob POSTs anônimos repetidos, vira amplificação de DB. Com o índice, o lookup é
 * um seek barato. Idempotente e portável (MySQL/PostgreSQL/SQLite): só cria se a
 * coluna existir e o índice já presente é absorvido pelo try/catch. Forma raw
 * Builder, recomendada para operações só-de-índice.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products') || ! $schema->hasColumn('marketplace_products', 'github_repo')) {
            return;
        }
        try {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->index('github_repo', 'mp_products_github_repo_idx');
            });
        } catch (\Throwable $e) {
            throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'duplicate'), $e);
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        try {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropIndex('mp_products_github_repo_idx');
            });
        } catch (\Throwable $e) {
            throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'check that'), $e);
        }
    },
];
