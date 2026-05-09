<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_digital_versions')) return;

        $schema->create('marketplace_digital_versions', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('product_id')->unsigned();
            $table->string('version', 40);
            $table->string('file_path', 255);
            $table->string('original_filename', 255)->nullable();
            $table->bigInteger('file_size')->unsigned()->default(0);
            $table->string('mime_type', 100)->nullable();
            $table->text('changelog')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->timestamps();

            $table->unique(['product_id', 'version']);
            $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_digital_versions');
    },
];
