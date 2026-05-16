<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_categories', function (Blueprint $table) {
    $table->increments('id');
    $table->string('name', 100);
    $table->string('slug', 120)->unique();
    $table->integer('parent_id')->unsigned()->nullable();
    $table->enum('type', ['physical', 'digital'])->default('physical');
    $table->integer('sort_order')->default(0);
    $table->timestamps();

    $table->foreign('parent_id')->references('id')->on('marketplace_categories')->onDelete('set null');
    $table->index(['type', 'sort_order']);
});
