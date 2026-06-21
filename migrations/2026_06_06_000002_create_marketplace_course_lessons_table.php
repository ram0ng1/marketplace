<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_course_lessons', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('course_id')->unsigned();
    $table->string('title', 200);
    $table->text('description')->nullable();
    $table->smallInteger('position')->unsigned()->default(0);
    $table->string('source', 10)->default('embed');
    $table->string('video_url', 500)->nullable();
    $table->string('file_path', 255)->nullable();
    $table->string('original_filename', 255)->nullable();
    $table->bigInteger('file_size')->unsigned()->default(0);
    $table->string('mime_type', 100)->nullable();
    $table->integer('duration_seconds')->unsigned()->default(0);
    $table->boolean('is_preview')->default(false);
    $table->timestamps();

    $table->index(['course_id', 'position'], 'mp_lessons_course_pos_idx');
    $table->foreign('course_id', 'mp_lessons_course_fk')
        ->references('id')->on('marketplace_courses')->onDelete('cascade');
});
