<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_order_items', [
    'revoke_notified_at' => ['dateTime', 'nullable' => true],
]);
