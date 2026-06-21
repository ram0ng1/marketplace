<?php

use Flarum\Database\Migration;

return Migration::addColumns('marketplace_products', [
    'stripe_product_id' => ['string', 'length' => 120, 'nullable' => true, 'after' => 'stripe_price_id'],
]);
