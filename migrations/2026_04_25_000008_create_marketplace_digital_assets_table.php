<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'unique_per_buyer')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                // Quando true, cada compra consome 1 arquivo do pool (modo
                // ingressos digitais / códigos únicos / chaves serial).
                $table->boolean('unique_per_buyer')->default(false)->after('type');
            });
        }

        if (! $schema->hasTable('marketplace_digital_assets')) {
            $schema->create('marketplace_digital_assets', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('product_id')->unsigned();
                $table->string('filename', 255);            // nome original
                $table->string('path', 255);                // caminho relativo em storage/
                $table->bigInteger('file_size')->unsigned()->default(0);
                $table->string('mime_type', 100)->nullable();
                $table->integer('claimed_by_order_item_id')->unsigned()->nullable();
                $table->timestamp('claimed_at')->nullable();
                $table->timestamps();

                $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
                $table->foreign('claimed_by_order_item_id')->references('id')->on('marketplace_order_items')->onDelete('set null');
                $table->index(['product_id', 'claimed_by_order_item_id'], 'mp_assets_pid_claim_idx');
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_digital_assets');
        if ($schema->hasColumn('marketplace_products', 'unique_per_buyer')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('unique_per_buyer');
            });
        }
    },
];
