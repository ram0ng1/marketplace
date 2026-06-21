<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_product_invites', [
    'comp' => ['boolean', 'default' => false],
    'trial_days' => ['smallInteger', 'unsigned' => true, 'default' => 0],
]);
