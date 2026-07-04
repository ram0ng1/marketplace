<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Secret do webhook do GitHub POR PRODUTO composer: cada repositório vinculado
 * assina o webhook com o segredo do seu próprio produto, isolando um vazamento a
 * um único repo. O GithubWebhookController valida a assinatura contra o segredo
 * do produto casado pelo repo (com fallback para o segredo global, BC).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_products', 'github_webhook_secret')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('github_webhook_secret', 64)->nullable()->after('github_repo');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'github_webhook_secret')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('github_webhook_secret');
            });
        }
    },
];
