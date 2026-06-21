<?php

use Flarum\Database\Migration;
use Illuminate\Database\Schema\Blueprint;

/**
 * Livro como entidade de catálogo (espelha marketplace_courses). A venda é
 * feita por um produto digital que aponta para o livro (products.book_id); o
 * arquivo (PDF/epub) é entregue pelo pipeline digital seguro já existente. O
 * livro em si só descreve os metadados e a curadoria do estande.
 */
return Migration::createTableIfNotExists('marketplace_books', function (Blueprint $table) {
    $table->increments('id');
    $table->string('title', 200);
    $table->string('slug', 200)->nullable();
    $table->string('authors', 255)->nullable();
    $table->string('isbn', 32)->nullable();
    $table->string('language', 40)->nullable();
    $table->string('format', 20)->default('ebook'); // ebook | pdf | epub | audiobook
    $table->string('publisher', 160)->nullable();
    $table->smallInteger('year')->unsigned()->nullable();
    $table->string('edition', 60)->nullable();
    $table->string('cover_image', 255)->nullable();
    $table->string('sample_url', 500)->nullable();
    $table->integer('page_count')->unsigned()->nullable();
    $table->text('overview')->nullable();
    $table->boolean('active')->default(true);
    $table->timestamps();

    $table->unique('slug', 'mp_books_slug_uniq');
    $table->index('active', 'mp_books_active_idx');
});
