<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_subscriptions')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $t) use ($schema) {
                if (! $schema->hasColumn('marketplace_subscriptions', 'last_reminder_at')) {
                    $t->timestamp('last_reminder_at')->nullable()->after('last_checked_at');
                }
                if (! $schema->hasColumn('marketplace_subscriptions', 'expired_notified_at')) {
                    $t->timestamp('expired_notified_at')->nullable()->after('last_reminder_at');
                }
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_subscriptions')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_subscriptions', 'last_reminder_at'))    $t->dropColumn('last_reminder_at');
                if ($schema->hasColumn('marketplace_subscriptions', 'expired_notified_at')) $t->dropColumn('expired_notified_at');
            });
        }
    },
];
