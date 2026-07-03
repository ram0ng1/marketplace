<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Tags de produto (rótulos livres tipo "compatível com X", "responsivo", "dark
 * mode") + pivot produto↔tag. Alimentam os filtros facetados da loja. Tags são
 * criadas sob demanda ao salvar um produto (firstOrCreate por slug).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_tags')) {
            $schema->create('marketplace_tags', function (Blueprint $table) {
                $table->increments('id');
                $table->string('name', 60);
                $table->string('slug', 60)->unique();
                $table->timestamps();
            });
        }
        if (! $schema->hasTable('marketplace_product_tag')) {
            $schema->create('marketplace_product_tag', function (Blueprint $table) {
                $table->integer('product_id')->unsigned();
                $table->integer('tag_id')->unsigned();
                $table->primary(['product_id', 'tag_id']);
                $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
                $table->foreign('tag_id')->references('id')->on('marketplace_tags')->onDelete('cascade');
                $table->index('tag_id');
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_product_tag');
        $schema->dropIfExists('marketplace_tags');
    },
];
