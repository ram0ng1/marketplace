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
 * Idempotente: pode rodar múltiplas vezes sem efeito colateral.
 */
return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();

        // 1. Promove "incomplete" → "active" quando OrderActivation activated.
        $db->statement("
            UPDATE marketplace_subscriptions s
            INNER JOIN marketplace_order_activations a ON a.order_id = s.order_id
            SET s.status = 'active'
            WHERE s.status = 'incomplete'
              AND a.status = 'activated'
        ");

        // 2. Linka user_id de subs órfãs cujo Order já tem dono.
        $db->statement("
            UPDATE marketplace_subscriptions s
            INNER JOIN marketplace_orders o ON o.id = s.order_id
            SET s.user_id = o.user_id
            WHERE s.user_id IS NULL
              AND o.user_id IS NOT NULL
        ");
    },

    'down' => function (Builder $schema) {
        // Sem rollback: a normalização é correção de dados, não estrutura.
    },
];
