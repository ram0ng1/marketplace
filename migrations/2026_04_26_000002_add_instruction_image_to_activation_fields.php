<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_activation_fields', [
    'instruction_image_path' => ['string', 'length' => 500, 'nullable' => true],
]);
