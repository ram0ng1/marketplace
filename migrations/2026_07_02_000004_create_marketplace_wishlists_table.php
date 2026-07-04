<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Lista de desejos do comprador. Uma linha por (user, produto), única. Guarda
 * `alert_price` para o alerta de queda de preço: quando o preço cai abaixo do
 * último valor alertado, o NotifyPriceDropJob avisa e atualiza esse campo.
 */
return Migration::createTableIfNotExists('marketplace_wishlists', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('user_id')->unsigned();
    $table->integer('product_id')->unsigned();
    $table->decimal('alert_price', 10, 2)->nullable();
    $table->dateTime('alerted_at')->nullable();
    $table->timestamps();

    $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
    $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
    $table->unique(['user_id', 'product_id'], 'mp_wishlist_user_product_uq');
    $table->index('product_id', 'mp_wishlist_product_idx');
});
