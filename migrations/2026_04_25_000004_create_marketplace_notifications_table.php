<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_notifications')) return;
        $schema->create('marketplace_notifications', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id')->unsigned()->nullable();
            $table->string('email', 180);
            $table->string('type', 60);          // renewal_reminder | expired | welcome
            $table->string('subject', 255);
            $table->text('body')->nullable();
            $table->string('related_type', 60)->nullable();   // 'subscription' | 'order'
            $table->integer('related_id')->unsigned()->nullable();
            $table->string('status', 20)->default('sent');    // sent | failed
            $table->text('error')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->index(['user_id', 'created_at']);
            $table->index(['type', 'created_at']);
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_notifications');
    },
];
