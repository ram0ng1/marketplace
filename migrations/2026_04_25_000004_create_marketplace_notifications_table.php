<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_notifications', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('user_id')->unsigned()->nullable();
    $table->string('email', 180);
    $table->string('type', 60);
    $table->string('subject', 255);
    $table->text('body')->nullable();
    $table->string('related_type', 60)->nullable();
    $table->integer('related_id')->unsigned()->nullable();
    $table->string('status', 20)->default('sent');
    $table->text('error')->nullable();
    $table->timestamp('created_at')->nullable();

    $table->index(['user_id', 'created_at']);
    $table->index(['type', 'created_at']);
});
