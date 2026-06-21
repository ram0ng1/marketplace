<?php

use Illuminate\Database\Schema\Builder;

/**
 * Data migration (cleanup do setting legacy de e-mail manual welcome). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        $schema->getConnection()->table('settings')
            ->whereIn('key', [
                'marketplace.email_manual_welcome_enabled',
            ])
            ->delete();
    },
    'down' => function (Builder $schema) {
    },
];
