<?php

use Illuminate\Database\Schema\Builder;

/**
 * O kill-switch de planos foi unificado num único toggle (`plans_enabled`). O
 * antigo `subscriptions_enabled` (que só escondia a vitrine /plans) virou
 * redundante e foi removido do código. Apaga a row persistida pra não deixar
 * setting órfã na tabela `settings`.
 *
 * O closure recebe o `Schema\Builder` no 1º argumento (não um
 * `ConnectionInterface`); a connection sai de `$schema->getConnection()`.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('settings')) {
            return;
        }
        $schema->getConnection()
            ->table('settings')
            ->where('key', 'marketplace.subscriptions_enabled')
            ->delete();
    },
    'down' => fn () => null,
];
