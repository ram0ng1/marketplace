<?php

use Illuminate\Database\ConnectionInterface;

/**
 * O kill-switch de planos foi unificado num único toggle (`plans_enabled`). O
 * antigo `subscriptions_enabled` (que só escondia a vitrine /plans) virou
 * redundante e foi removido do código. Apaga a row persistida pra não deixar
 * setting órfã na tabela `settings`.
 */
return [
    'up' => function (ConnectionInterface $db) {
        $db->table('settings')
            ->where('key', 'marketplace.subscriptions_enabled')
            ->delete();
    },
    'down' => fn () => null,
];
