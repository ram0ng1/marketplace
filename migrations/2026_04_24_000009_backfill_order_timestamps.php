<?php

use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();

        // Pedidos sem created_at: usa paid_at, ou agora.
        $db->statement("
            UPDATE marketplace_orders
            SET created_at = COALESCE(paid_at, NOW())
            WHERE created_at IS NULL
        ");
        $db->statement("
            UPDATE marketplace_orders
            SET updated_at = COALESCE(updated_at, created_at)
            WHERE updated_at IS NULL
        ");

        // Itens sem created_at: herda do pedido pai.
        $db->statement("
            UPDATE marketplace_order_items oi
            JOIN marketplace_orders o ON o.id = oi.order_id
            SET oi.created_at = COALESCE(oi.created_at, o.created_at)
            WHERE oi.created_at IS NULL
        ");
        $db->statement("
            UPDATE marketplace_order_items
            SET updated_at = COALESCE(updated_at, created_at)
            WHERE updated_at IS NULL
        ");
    },
    'down' => function (Builder $schema) {
        // No-op: backfill é seguro manter.
    },
];
