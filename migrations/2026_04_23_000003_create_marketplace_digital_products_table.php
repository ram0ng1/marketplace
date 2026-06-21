<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_digital_products', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('product_id')->unsigned()->unique();
    $table->string('file_path', 255);
    $table->string('original_filename', 255)->nullable();
    $table->bigInteger('file_size')->unsigned()->default(0);
    $table->string('mime_type', 100)->nullable();
    $table->integer('download_limit')->default(5);
    $table->timestamps();

    $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
});
