<?php

use Flarum\Database\Migration;

/**
 * Adiciona coluna JSON `screenshots` em marketplace_products.
 * Armazena um array de filenames relativos a public/assets/marketplace/.
 */
return Migration::addColumns('marketplace_products', [
    'screenshots' => ['json', 'nullable' => true],
]);
