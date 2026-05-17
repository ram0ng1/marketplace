<?php

use Illuminate\Database\Schema\Builder;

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
