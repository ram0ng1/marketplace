<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Índices para colunas quentes que hoje dependem do índice implícito da FK —
 * que o MySQL cria automaticamente, mas PostgreSQL e SQLite NÃO. Sem isso, as
 * buscas abaixo viram full scan nas duas engines em tabelas de crescimento
 * contínuo:
 *  - order_items(product_id): ProductOwnership::ownedFromSet faz whereIn em todo
 *    render de listagem; delete/refund/review fazem where/exists por produto.
 *  - subscriptions(order_id): settlement + dedup buscam por order_id (sem FK nem
 *    índice em nenhuma engine).
 *  - notifications(related_type, related_id): dedup de welcome-email faz exists()
 *    por webhook numa log table.
 *  - orders(stripe_session_id): webhook de pagamento resolve a order por isso
 *    (branch OR fora do unique de `reference`).
 *  - coupon_redemptions(coupon_id, order_id): idempotência de resgate (exists()).
 *  - download_logs(user_id): export GDPR ordena por usuário numa log sem fim.
 *
 * Idempotente e portável (MySQL/PostgreSQL/SQLite): cada índice só é criado se a
 * tabela existir; um índice já presente é absorvido pelo try/catch. Forma raw
 * Builder, recomendada para operações só-de-índice.
 */
return [
    'up' => function (Builder $schema) {
        $add = function (string $table, callable $cb) use ($schema) {
            if (! $schema->hasTable($table)) {
                return;
            }
            try {
                $schema->table($table, $cb);
            } catch (\Throwable $e) {
                throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'duplicate'), $e);
            }
        };

        $add('marketplace_order_items', function (Blueprint $t) {
            $t->index('product_id', 'mp_oi_product_idx');
        });
        $add('marketplace_subscriptions', function (Blueprint $t) {
            $t->index('order_id', 'mp_subs_order_idx');
        });
        $add('marketplace_notifications', function (Blueprint $t) {
            $t->index(['related_type', 'related_id'], 'mp_notif_related_idx');
        });
        $add('marketplace_orders', function (Blueprint $t) {
            $t->index('stripe_session_id', 'mp_orders_session_idx');
        });
        $add('marketplace_coupon_redemptions', function (Blueprint $t) {
            $t->index(['coupon_id', 'order_id'], 'mp_coupon_redeem_coupon_order_idx');
        });
        $add('marketplace_download_logs', function (Blueprint $t) {
            $t->index('user_id', 'mp_dl_user_idx');
        });
    },
    'down' => function (Builder $schema) {
        $drop = function (string $table, string $index) use ($schema) {
            if (! $schema->hasTable($table)) {
                return;
            }
            try {
                $schema->table($table, fn (Blueprint $t) => $t->dropIndex($index));
            } catch (\Throwable $e) {
                throw_unless(str_contains(strtolower($e->getMessage()), 'exist') || str_contains(strtolower($e->getMessage()), 'check that'), $e);
            }
        };

        $drop('marketplace_order_items', 'mp_oi_product_idx');
        $drop('marketplace_subscriptions', 'mp_subs_order_idx');
        $drop('marketplace_notifications', 'mp_notif_related_idx');
        $drop('marketplace_orders', 'mp_orders_session_idx');
        $drop('marketplace_coupon_redemptions', 'mp_coupon_redeem_coupon_order_idx');
        $drop('marketplace_download_logs', 'mp_dl_user_idx');
    },
];
