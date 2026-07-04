<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Denúncias de produto (DMCA / conteúdo proibido / malware / etc.) que alimentam
 * a fila de moderação do admin. Um usuário pode ter uma denúncia aberta por
 * produto; o controller bloqueia duplicata pendente. `status` percorre
 * pending → reviewing → resolved|dismissed.
 */
return Migration::createTableIfNotExists('marketplace_product_reports', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('product_id')->unsigned();
    $table->integer('reporter_id')->unsigned()->nullable();
    $table->string('reason', 40);
    $table->text('details')->nullable();
    $table->string('status', 20)->default('pending');
    $table->text('resolution_note')->nullable();
    $table->integer('handled_by')->unsigned()->nullable();
    $table->dateTime('handled_at')->nullable();
    $table->timestamps();

    $table->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
    $table->foreign('reporter_id')->references('id')->on('users')->onDelete('set null');
    $table->foreign('handled_by')->references('id')->on('users')->onDelete('set null');
    $table->index(['status', 'created_at'], 'mp_reports_status_idx');
    $table->index(['product_id', 'status'], 'mp_reports_product_idx');
});
