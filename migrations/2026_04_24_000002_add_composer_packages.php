<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona package_name em marketplace_products (com índice) e cria a tabela
 * marketplace_tokens com FK para users. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'package_name')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('package_name', 140)->nullable()->after('features');
                $table->index('package_name');
            });
        }

        if (! $schema->hasTable('marketplace_tokens')) {
            $schema->create('marketplace_tokens', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('user_id')->unsigned();
                $table->string('token', 64)->unique();
                $table->string('name', 120)->nullable();
                $table->timestamp('last_used_at')->nullable();
                $table->timestamp('revoked_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'revoked_at']);
                $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_tokens');

        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'package_name')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropIndex(['package_name']);
                $table->dropColumn('package_name');
            });
        }
    },
];
