<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Coleções curadas de produtos (ex "Escolhas do time", "Novidades de julho") +
 * pivot ordenado coleção↔produto. Admin monta; a loja exibe cada coleção como
 * uma vitrine. Aditivo — não toca preço/checkout.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_collections')) {
            $schema->create('marketplace_collections', function (Blueprint $table) {
                $table->increments('id');
                $table->string('name', 120);
                $table->string('slug', 140)->unique();
                $table->text('description')->nullable();
                $table->boolean('active')->default(true);
                $table->integer('position')->default(0);
                $table->timestamps();
            });
        }
        if (! $schema->hasTable('marketplace_collection_product')) {
            $schema->create('marketplace_collection_product', function (Blueprint $table) {
                $table->integer('collection_id')->unsigned();
                $table->integer('product_id')->unsigned();
                $table->integer('position')->default(0);
                $table->primary(['collection_id', 'product_id']);
                $table->foreign('collection_id')->references('id')->on('marketplace_collections')->onDelete('cascade');
                $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
                $table->index('product_id');
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_collection_product');
        $schema->dropIfExists('marketplace_collections');
    },
];
