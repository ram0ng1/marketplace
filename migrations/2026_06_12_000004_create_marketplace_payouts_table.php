<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Espelho local do repasse (Transfer) ao vendedor, um por (pedido, vendedor).
 * O UNIQUE (order_id, seller_id) é o backstop de idempotência do split — junto
 * da idempotency-key do Stripe (`transfer-order-{id}-seller-{id}`) garante
 * exatamente um Transfer por par, mesmo com re-entrega/retry de webhook.
 * `status`: held (vendedor sem payouts) | paid (Transfer criado) | failed.
 */
return Migration::createTableIfNotExists('marketplace_payouts', function (Blueprint $table) {
    $table->increments('id');
    $table->unsignedInteger('order_id');
    $table->unsignedInteger('seller_id');
    $table->decimal('amount', 10, 2)->default(0);
    $table->decimal('application_fee_amount', 10, 2)->default(0);
    $table->string('currency', 8)->default('BRL');
    $table->string('status', 20)->default('held');
    $table->string('stripe_transfer_id', 255)->nullable();
    $table->string('stripe_payout_id', 255)->nullable();
    $table->text('error')->nullable();
    $table->timestamps();

    $table->unique(['order_id', 'seller_id'], 'mp_payouts_order_seller_uniq');
    $table->index('seller_id', 'mp_payouts_seller_idx');
    $table->index('status', 'mp_payouts_status_idx');
});
