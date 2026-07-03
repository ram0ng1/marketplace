<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * ID do webhook criado no GitHub para o repositório do produto — permite ao app
 * atualizar (novo secret ao rotacionar) e remover o hook sem duplicar. O webhook
 * é criado/atualizado via API do GitHub com o token OAuth (escopo `repo` cobre
 * hooks), dispensando o cadastro manual em Settings → Webhooks do repositório.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_products', 'github_webhook_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->unsignedBigInteger('github_webhook_id')->nullable()->after('github_webhook_secret');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'github_webhook_id')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('github_webhook_id');
            });
        }
    },
];
