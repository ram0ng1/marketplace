<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_subscriptions', [
    'last_reminder_at'    => ['timestamp', 'nullable' => true],
    'expired_notified_at' => ['timestamp', 'nullable' => true],
]);
