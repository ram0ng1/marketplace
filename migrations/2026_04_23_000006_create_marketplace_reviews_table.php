<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_reviews', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('user_id')->unsigned();
    $table->integer('product_id')->unsigned();
    $table->tinyInteger('rating')->unsigned();
    $table->text('comment')->nullable();
    $table->boolean('approved')->default(true);
    $table->timestamps();

    $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
    $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
    $table->unique(['user_id', 'product_id']);
    $table->index('product_id');
});
