<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_download_logs', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('order_item_id')->unsigned();
    $table->integer('user_id')->unsigned()->nullable();
    $table->string('ip', 45)->nullable();
    $table->timestamp('downloaded_at')->useCurrent();

    $table->foreign('order_item_id')->references('id')->on('marketplace_order_items')->onDelete('cascade');
    $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');
    $table->index('order_item_id');
});
