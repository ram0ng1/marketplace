<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Loja de vendedor (marketplace multivendedor). Cada membro autorizado
 * (permissão marketplace.sell) abre uma loja; ela nasce `pending` e só fica
 * pública após aprovação do admin. O vínculo com a conta Stripe do vendedor
 * (Connect Standard, acct_…) é gravado em `stripe_account_id` na F1, em texto
 * plano de propósito: o id da conta é um IDENTIFICADOR, não material de chave
 * — inútil sem o secret da plataforma (que nunca expomos) e precisa ser
 * consultável para casar o webhook account.updated ao vendedor. O access_token
 * do OAuth (o segredo de fato) NÃO é persistido: os repasses são iniciados
 * pela conta plataforma (separate charges & transfers). `seller_id NULL` em
 * products = produto do admin/legado (comportamento inalterado).
 */
return Migration::createTableIfNotExists('marketplace_sellers', function (Blueprint $table) {
    $table->increments('id');
    $table->unsignedInteger('user_id');
    $table->string('store_name', 120);
    $table->string('store_slug', 140);
    $table->text('bio')->nullable();
    $table->string('logo', 255)->nullable();
    $table->string('status', 20)->default('pending');

    $table->string('stripe_account_id', 255)->nullable();
    $table->boolean('charges_enabled')->default(false);
    $table->boolean('payouts_enabled')->default(false);
    $table->timestamp('stripe_connected_at')->nullable();

    $table->decimal('commission_rate', 5, 2)->nullable();

    $table->decimal('rating_avg', 3, 2)->default(0);
    $table->unsignedInteger('rating_count')->default(0);

    $table->timestamps();

    $table->unique('user_id', 'mp_sellers_user_uniq');
    $table->unique('store_slug', 'mp_sellers_slug_uniq');
    $table->index('status', 'mp_sellers_status_idx');
});
