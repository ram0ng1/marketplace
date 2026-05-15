<?php

use Illuminate\Database\Schema\Builder;

/**
 * Normalização one-shot: corrige Subscriptions criadas pelo OrderObserver
 * com status 'incomplete' (placeholder de ativação manual) cuja
 * OrderActivation já foi marcada como 'activated' pelo admin.
 *
 * Sem isso, /my/subscriptions filtra fora (filter "Ativas" só inclui
 * active/trialing/past_due) e o ícone "já possui" no /shop também não
 * aparece (ShowProductController checa hasAccess statuses).
 *
 * Também garante user_id em subs cujos pedidos já têm dono — cobre o
 * cenário de webhook do Stripe que chegou antes de auto_create_user
 * provisionar a conta.
 *
 * Portabilidade: usa sub-select correlacionado em vez de UPDATE … JOIN
 * (MySQL-only). Funciona em MySQL/MariaDB/PostgreSQL/SQLite. Honra
 * db.prefix.
 *
 * Idempotente: pode rodar múltiplas vezes sem efeito colateral.
 */
return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();
        if (! $schema->hasTable('marketplace_subscriptions')) return;
        if (! $schema->hasTable('marketplace_order_activations')) return;
        if (! $schema->hasTable('marketplace_orders')) return;

        $prefix = $db->getTablePrefix();
        $subs   = $prefix . 'marketplace_subscriptions';
        $acts   = $prefix . 'marketplace_order_activations';
        $orders = $prefix . 'marketplace_orders';

        // 1. Promove "incomplete" → "active" quando OrderActivation activated.
        $db->statement(
            "UPDATE {$subs} SET status = 'active' "
            . "WHERE status = 'incomplete' "
            . "AND EXISTS (SELECT 1 FROM {$acts} "
            . "WHERE {$acts}.order_id = {$subs}.order_id AND {$acts}.status = 'activated')"
        );

        // 2. Linka user_id de subs órfãs cujo Order já tem dono.
        $db->statement(
            "UPDATE {$subs} SET user_id = ("
            . "SELECT user_id FROM {$orders} WHERE {$orders}.id = {$subs}.order_id"
            . ") "
            . "WHERE user_id IS NULL "
            . "AND EXISTS (SELECT 1 FROM {$orders} "
            . "WHERE {$orders}.id = {$subs}.order_id AND {$orders}.user_id IS NOT NULL)"
        );
    },

    'down' => function (Builder $schema) {
        // Sem rollback: a normalização é correção de dados, não estrutura.
    },
];
