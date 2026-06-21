<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Cria marketplace_bundles + marketplace_bundle_products e adiciona colunas
 * bundle_id em marketplace_cart_items/marketplace_order_items, ainda relaxando
 * product_id em cart_items via ALTER raw. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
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
        if ($schema->hasTable('marketplace_cart_items') && ! $schema->hasColumn('marketplace_cart_items', 'bundle_id')) {
            $schema->table('marketplace_cart_items', function (Blueprint $t) {
                $t->integer('bundle_id')->unsigned()->nullable()->after('product_id');
                $t->foreign('bundle_id')->references('id')->on('marketplace_bundles')->onDelete('cascade');
                $t->index(['bundle_id']);
            });
        }
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'bundle_id')) {
            $schema->table('marketplace_order_items', function (Blueprint $t) {
                $t->integer('bundle_id')->unsigned()->nullable()->after('product_id');
                $t->string('bundle_name', 180)->nullable()->after('bundle_id');
            });
        }
        if ($schema->hasTable('marketplace_cart_items')) {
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
