<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_stripe_events', function (Blueprint $table) {
    $table->increments('id');
    $table->string('event_id', 191)->unique();
    $table->string('event_type', 100);
    $table->string('processing_status', 20)->default('queued');
    $table->text('raw_body');
    $table->text('processing_error')->nullable();
    $table->timestamps();

    $table->index(['processing_status', 'created_at']);
});
