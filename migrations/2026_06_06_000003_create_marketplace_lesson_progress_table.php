<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

return Migration::createTableIfNotExists('marketplace_lesson_progress', function (Blueprint $table) {
    $table->increments('id');
    $table->integer('user_id')->unsigned();
    $table->integer('lesson_id')->unsigned();
    $table->integer('course_id')->unsigned();
    $table->integer('watched_seconds')->unsigned()->default(0);
    $table->integer('last_position')->unsigned()->default(0);
    $table->boolean('completed')->default(false);
    $table->timestamp('completed_at')->nullable();
    $table->string('unlock_code', 16)->nullable();
    $table->timestamps();

    $table->unique(['user_id', 'lesson_id'], 'mp_lprog_user_lesson_uniq');
    $table->index(['user_id', 'course_id'], 'mp_lprog_user_course_idx');
    $table->foreign('lesson_id', 'mp_lprog_lesson_fk')
        ->references('id')->on('marketplace_course_lessons')->onDelete('cascade');
    $table->foreign('user_id', 'mp_lprog_user_fk')
        ->references('id')->on('users')->onDelete('cascade');
});
