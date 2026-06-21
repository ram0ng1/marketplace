<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_products', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('category_id')->unsigned();
    $table->string('name', 180);
    $table->string('slug', 200)->unique();
    $table->decimal('price', 10, 2);
    $table->decimal('shipping_cost', 10, 2)->default(0);
    $table->integer('stock')->default(0);
    $table->string('type', 20);
    $table->string('image', 255)->nullable();
    $table->text('description')->nullable();
    $table->text('features')->nullable();
    $table->boolean('active')->default(true);
    $table->integer('views')->default(0);
    $table->timestamps();

    $table->foreign('category_id')->references('id')->on('marketplace_categories');
    $table->index(['active', 'type']);
    $table->index('category_id');
});
