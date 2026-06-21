<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_subscriptions', [
    'revoke_notified_at' => ['dateTime', 'nullable' => true],
]);
