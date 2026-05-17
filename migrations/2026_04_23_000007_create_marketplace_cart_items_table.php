<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_cart_items')) return;
        $schema->create('marketplace_cart_items', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id')->unsigned()->nullable();
            $table->string('session_key', 80)->nullable();
            $table->integer('product_id')->unsigned();
            $table->integer('quantity')->default(1);
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
            $table->index(['user_id', 'product_id']);
            $table->index(['session_key', 'product_id']);
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_cart_items');
    },
];
