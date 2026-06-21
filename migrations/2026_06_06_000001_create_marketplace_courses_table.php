<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Curso como entidade independente do catálogo de produtos. A venda é
 * feita por um produto que aponta para o curso (marketplace_products.course_id);
 * o curso em si só descreve o conteúdo e as regras de liberação.
 */
return Migration::createTableIfNotExists('marketplace_courses', function (Blueprint $table) {
    $table->increments('id');
    $table->string('title', 200);
    $table->string('slug', 200)->nullable();
    $table->text('overview')->nullable();
    $table->string('intro_video_url', 500)->nullable();
    $table->string('image', 255)->nullable();
    $table->smallInteger('lesson_count')->unsigned()->default(0);
    $table->smallInteger('unlock_threshold_pct')->unsigned()->default(70);
    $table->smallInteger('heartbeat_interval')->unsigned()->default(10);
    $table->boolean('active')->default(true);
    $table->timestamps();

    $table->unique('slug', 'mp_courses_slug_uniq');
});
