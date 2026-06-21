<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_activation_fields', [
    'prompt_at_checkout' => ['boolean', 'default' => false],
]);
