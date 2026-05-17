<?php

use Illuminate\Database\Schema\Builder;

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
