<?php

use Flarum\Database\Migration;

/**
 * Marca produtos oferecidos como "order bump" no checkout — um add-on de 1
 * clique curado pelo admin. Alimenta o endpoint /marketplace/order-bumps, que
 * a página de checkout consome para sugerir itens antes do pagamento.
 */
return Migration::addColumns('marketplace_products', [
    'order_bump' => ['boolean', 'default' => false],
]);
