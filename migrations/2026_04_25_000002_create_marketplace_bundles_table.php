<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_bundles')) {
            $schema->create('marketplace_bundles', function (Blueprint $table) {
                $table->increments('id');
                $table->string('name', 180);
                $table->string('slug', 180)->unique();
                $table->text('description')->nullable();
                $table->string('image', 255)->nullable();
                $table->decimal('price', 10, 2);
                $table->boolean('active')->default(true);
                $table->integer('sort_order')->default(0);
                $table->timestamps();
            });
        }
        if (! $schema->hasTable('marketplace_bundle_products')) {
            $schema->create('marketplace_bundle_products', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('bundle_id')->unsigned();
                $table->integer('product_id')->unsigned();
                $table->integer('quantity')->default(1);

                $table->foreign('bundle_id')->references('id')->on('marketplace_bundles')->onDelete('cascade');
                $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
                $table->unique(['bundle_id', 'product_id']);
            });
        }
        // Cart agora aceita bundle_id (alternativo a product_id) para
        // representar uma compra de bundle como linha única.
        if ($schema->hasTable('marketplace_cart_items') && ! $schema->hasColumn('marketplace_cart_items', 'bundle_id')) {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->integer('bundle_id')->unsigned()->nullable()->after('product_id');
                $t->foreign('bundle_id')->references('id')->on('marketplace_bundles')->onDelete('cascade');
                $t->index(['bundle_id']);
            });
        }
        // OrderItem ganha bundle_id pra agrupar items do mesmo bundle
        // num pedido (UI do detalhe pode mostrá-los agrupados).
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'bundle_id')) {
            $schema->table('marketplace_order_items', function (Blueprint $t) {
                $t->integer('bundle_id')->unsigned()->nullable()->after('product_id');
                $t->string('bundle_name', 180)->nullable()->after('bundle_id');
            });
        }
        // product_id em cart_items vira nullable para permitir bundle puro
        // (linha de cart sem product_id, só bundle_id).
        if ($schema->hasTable('marketplace_cart_items')) {
            // MySQL/MariaDB: alteração de nullable via raw para evitar dependência
            // do doctrine/dbal.
            try {
                $schema->getConnection()->statement(
                    "ALTER TABLE marketplace_cart_items MODIFY product_id INT UNSIGNED NULL"
                );
            } catch (\Throwable) {}
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_cart_items') && $schema->hasColumn('marketplace_cart_items', 'bundle_id')) {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->dropForeign(['bundle_id']);
                $t->dropColumn('bundle_id');
            });
        }
        if ($schema->hasTable('marketplace_order_items') && $schema->hasColumn('marketplace_order_items', 'bundle_id')) {
            $schema->table('marketplace_order_items', function (Blueprint $t) {
                $t->dropColumn(['bundle_id', 'bundle_name']);
            });
        }
        $schema->dropIfExists('marketplace_bundle_products');
        $schema->dropIfExists('marketplace_bundles');
    },
];
