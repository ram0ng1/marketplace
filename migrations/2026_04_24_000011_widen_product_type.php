<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Altera `marketplace_products.type` de ENUM('physical','digital') para
 * VARCHAR(20) — permite novos valores de tipo (`service`, etc.) sem
 * mais ALTER MODIFY ENUM.
 *
 * Forma raw Builder usada por §26 — `Flarum\Database\Migration::addColumns`
 * adiciona colunas, não suporta `$table->...->change()`; mudanças de tipo
 * precisam da closure crua.
 *
 * Portabilidade: `$table->string('type', 20)->default('digital')->change()`
 * gera SQL apropriado em MySQL/MariaDB (`MODIFY`), PostgreSQL (`ALTER COLUMN
 * TYPE`) e SQLite (rebuild da tabela). A versão anterior usava SQL bruto
 * `ALTER TABLE MODIFY` MySQL-only que falhava silenciosamente em PG/SQLite.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) return;
        if (! $schema->hasColumn('marketplace_products', 'type')) return;

        $schema->table('marketplace_products', function (Blueprint $table) {
            $table->string('type', 20)->default('digital')->change();
        });
    },
    /**
     * Down só faz sentido em MySQL/MariaDB (enums portáteis não existem em
     * PostgreSQL/SQLite via Schema Builder). Em outros drivers o down é no-op.
     */
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) return;
        if (! $schema->hasColumn('marketplace_products', 'type')) return;

        $driver = $schema->getConnection()->getDriverName();
        if ($driver === 'mysql' || $driver === 'mariadb') {
            $schema->getConnection()->statement(
                "ALTER TABLE marketplace_products MODIFY type ENUM('physical','digital') NOT NULL"
            );
        }
    },
];
