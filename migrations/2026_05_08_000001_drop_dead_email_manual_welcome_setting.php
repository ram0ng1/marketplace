<?php

use Illuminate\Database\Schema\Builder;

/**
 * Remove a setting `marketplace.email_manual_welcome_enabled` da tabela
 * `settings`. A chave era persistida com default '1' mas nunca foi lida
 * em PHP — o flag real de envio é o `send_email` do body do request em
 * CreateManualSubscriptionController. Sem rollback (sem dado a recuperar).
 *
 * Nota: o migrator do Flarum injeta um Schema\Builder na closure, não um
 * ConnectionInterface. Acessamos o connection via $schema->getConnection().
 */
return [
    'up' => function (Builder $schema) {
        $schema->getConnection()->table('settings')
            ->whereIn('key', [
                'marketplace.email_manual_welcome_enabled',
            ])
            ->delete();
    },
    'down' => function (Builder $schema) {
        // sem rollback — a chave era órfã, não há estado a restaurar.
    },
];
