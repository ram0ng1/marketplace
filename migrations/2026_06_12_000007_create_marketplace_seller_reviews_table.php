<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Avaliação de VENDEDOR (distinta da review de produto). Só quem comprou do
 * vendedor pode avaliar (prova de compra via order_id), e cada autor avalia
 * cada loja uma vez (UNIQUE author_id+seller_id). Alimenta o rollup de nota em
 * marketplace_sellers e a vitrine do estande.
 */
return Migration::createTableIfNotExists('marketplace_seller_reviews', function (Blueprint $table) {
    $table->increments('id');
    $table->unsignedInteger('seller_id');
    $table->unsignedInteger('author_id');
    $table->unsignedInteger('order_id')->nullable();
    $table->unsignedTinyInteger('rating');
    $table->text('body')->nullable();
    $table->text('seller_reply')->nullable();
    $table->boolean('approved')->default(true);
    $table->timestamps();

    $table->unique(['author_id', 'seller_id'], 'mp_seller_reviews_author_seller_uniq');
    $table->index('seller_id', 'mp_seller_reviews_seller_idx');
});
