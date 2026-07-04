<?php

use Flarum\Database\Migration;

/**
 * Marca produtos em destaque (staff picks) — curados pelo admin. Alimenta o
 * filtro `featured` da loja e o selo no card. Coluna com índice para o filtro
 * ser barato na listagem.
 */
return Migration::addColumns('marketplace_products', [
    'featured' => ['boolean', 'default' => false],
]);
