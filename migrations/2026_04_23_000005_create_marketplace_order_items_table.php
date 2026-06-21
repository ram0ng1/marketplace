<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_order_items', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('order_id')->unsigned();
    $table->integer('product_id')->unsigned();
    $table->string('product_name', 180);
    $table->string('product_type', 20);
    $table->integer('quantity');
    $table->decimal('price', 10, 2);
    $table->integer('download_count')->default(0);
    $table->integer('download_limit')->default(0);
    $table->timestamps();

    $table->foreign('order_id')->references('id')->on('marketplace_orders')->onDelete('cascade');
    $table->foreign('product_id')->references('id')->on('marketplace_products');
    $table->index('order_id');
});
