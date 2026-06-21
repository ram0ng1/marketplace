<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_digital_products', [
    'processing_status' => ['string', 'length' => 20, 'nullable' => true],
    'processing_error'  => ['text', 'nullable' => true],
]);
