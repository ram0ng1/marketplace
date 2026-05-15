<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_order_items')) return;
        $schema->create('marketplace_order_items', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('order_id')->unsigned();
            $table->integer('product_id')->unsigned();
            $table->string('product_name', 180);
            $table->enum('product_type', ['physical', 'digital']);
            $table->integer('quantity');
            $table->decimal('price', 10, 2);
            $table->integer('download_count')->default(0);
            $table->integer('download_limit')->default(0);
            $table->timestamps();

            $table->foreign('order_id')->references('id')->on('marketplace_orders')->onDelete('cascade');
            $table->foreign('product_id')->references('id')->on('marketplace_products');
            $table->index('order_id');
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_order_items');
    },
];
