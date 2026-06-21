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

    // Nome de índice explícito e curto: o auto-gerado
    // (flarum_marketplace_stripe_events_processing_status_created_at_index, 67
    // chars) estoura o limite de 64 do MySQL/MariaDB.
    $table->index(['processing_status', 'created_at'], 'mp_se_status_created_idx');
});
