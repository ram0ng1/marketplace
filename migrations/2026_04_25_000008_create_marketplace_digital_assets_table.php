<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona unique_per_buyer em marketplace_products e cria a tabela
 * marketplace_digital_assets com FKs para products e order_items. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'unique_per_buyer')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('unique_per_buyer')->default(false)->after('type');
            });
        }

        if (! $schema->hasTable('marketplace_digital_assets')) {
            $schema->create('marketplace_digital_assets', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('product_id')->unsigned();
                $table->string('filename', 255);
                $table->string('path', 255);
                $table->bigInteger('file_size')->unsigned()->default(0);
                $table->string('mime_type', 100)->nullable();
                $table->integer('claimed_by_order_item_id')->unsigned()->nullable();
                $table->timestamp('claimed_at')->nullable();
                $table->timestamps();

                $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
                // Nome de FK explícito e curto: o auto-gerado pelo Laravel
                // (flarum_marketplace_digital_assets_claimed_by_order_item_id_foreign,
                // 66 chars) estoura o limite de 64 do MySQL/MariaDB.
                $table->foreign('claimed_by_order_item_id', 'mp_da_claim_oi_fk')->references('id')->on('marketplace_order_items')->onDelete('set null');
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
