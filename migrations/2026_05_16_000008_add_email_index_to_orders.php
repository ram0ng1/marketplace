<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona índice composto `(email, user_id)` em `marketplace_orders`.
 *
 * `UserProvisioner::handle` (chamado dentro do Stripe webhook) executa
 * `Order::where('email', $email)->whereNotNull('user_id')->where('created_at', '>=', $cutoff)`
 * para reconciliar compras de visitantes com a conta criada depois.
 * Sem índice em `email`, vira table scan assim que a tabela passa de
 * algumas milhares de linhas — e ainda dentro do SLA de 30s da Stripe.
 *
 * O composto cobre o WHERE inteiro (email primeiro, maior cardinalidade)
 * e ainda serve a query de admin que filtra `email` sozinho.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->index(['email', 'user_id'], 'mp_orders_email_user_idx');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_orders')) {
            return;
        }
        $schema->table('marketplace_orders', function (Blueprint $table) {
            $table->dropIndex('mp_orders_email_user_idx');
        });
    },
];
