<?php

use Illuminate\Database\Schema\Builder;

/**
 * Altera tipo de coluna existente (amplia ENUM('physical','digital') para VARCHAR(20) em type).
 * Forma raw Builder usada por §26 — `Flarum\Database\Migration::addColumns` adiciona colunas,
 * mas não suporta `$table->...->change()`; mudanças de tipo precisam da
 * closure crua.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')) {
            try {
                $schema->getConnection()->statement(
                    "ALTER TABLE marketplace_products MODIFY type VARCHAR(20) NOT NULL DEFAULT 'digital'"
                );
            } catch (\Throwable) { /* sqlite ou outro driver — ignora */ }
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')) {
            try {
                $schema->getConnection()->statement(
                    "ALTER TABLE marketplace_products MODIFY type ENUM('physical','digital') NOT NULL"
                );
            } catch (\Throwable) { /* silent */ }
        }
    },
];
