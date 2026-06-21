<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Snapshot de atribuição ao vendedor por item, gravado no momento do
 * pagamento (server-side; nunca do cliente — §7 mass-assignment).
 * `seller_id NULL` = item do admin/legado. `application_fee_amount` =
 * comissão retida pela plataforma; `seller_amount` = repasse ao vendedor;
 * `stripe_transfer_id` = id do Transfer criado na F1. Forma raw Builder com
 * guards de idempotência (§26).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;

        $has = fn (string $col) => $schema->hasColumn('marketplace_order_items', $col);
        if ($has('seller_id') && $has('application_fee_amount') && $has('seller_amount') && $has('stripe_transfer_id')) {
            return;
        }

        $schema->table('marketplace_order_items', function (Blueprint $table) use ($has) {
            if (! $has('seller_id')) {
                $table->unsignedInteger('seller_id')->nullable()->after('product_id');
                $table->index('seller_id', 'mp_oi_seller_idx');
            }
            if (! $has('application_fee_amount')) $table->decimal('application_fee_amount', 10, 2)->nullable();
            if (! $has('seller_amount'))          $table->decimal('seller_amount', 10, 2)->nullable();
            if (! $has('stripe_transfer_id'))     $table->string('stripe_transfer_id', 255)->nullable();
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;

        $has = fn (string $col) => $schema->hasColumn('marketplace_order_items', $col);

        $schema->table('marketplace_order_items', function (Blueprint $table) use ($has) {
            if ($has('seller_id')) {
                $table->dropIndex('mp_oi_seller_idx');
                $table->dropColumn('seller_id');
            }
            foreach (['application_fee_amount', 'seller_amount', 'stripe_transfer_id'] as $col) {
                if ($has($col)) $table->dropColumn($col);
            }
        });
    },
];
