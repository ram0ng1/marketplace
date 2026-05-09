<?php

use Illuminate\Database\Schema\Builder;

/**
 * Muda marketplace_products.type de ENUM('physical','digital') para VARCHAR(20).
 * Abre espaço para 'service' (SaaS, API, consultoria) e futuros tipos sem
 * precisar mexer no schema.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products')) {
            // DB-agnostic: MySQL aceita MODIFY, SQLite ignora (já é flexível)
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
