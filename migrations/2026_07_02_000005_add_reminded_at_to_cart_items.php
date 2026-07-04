<?php

use Flarum\Database\Migration;

/**
 * Marca de quando o comprador foi lembrado do carrinho abandonado. Fica em NULL
 * enquanto o carrinho está ativo; o comando de lembrete grava `now()` ao enviar
 * e só re-arma quando o carrinho volta a ser mexido (updated_at ultrapassa
 * reminded_at).
 */
return Migration::addColumns('marketplace_cart_items', [
    'reminded_at' => ['dateTime', 'nullable' => true],
]);
