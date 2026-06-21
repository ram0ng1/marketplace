<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_coupons', [
    'pending_reservations' => ['integer', 'unsigned' => true, 'default' => 0],
]);
