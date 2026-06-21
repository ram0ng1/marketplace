<?php

use Flarum\Database\Migration;

/**
 * Remove `allow_image` de `marketplace_activation_fields`.
 *
 * Coluna era legacy — declarada no fillable do model + cast bool, mas
 * nenhum consumidor (UI admin, validador, render do checkout) lê.
 * Mantê-la documentada como "(legacy, unused by the current UI)"
 * é o padrão "acknowledged no-op" recusado pelo §31.
 */
return Migration::dropColumns('marketplace_activation_fields', [
    'allow_image' => ['boolean', 'default' => false],
]);
