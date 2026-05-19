<?php

use Flarum\Database\Migration;

/**
 * Camada 6 — bind do composer token a domínio+IP na primeira chamada.
 * (Migration anterior tinha o nome de tabela errado e pulou silenciosamente.)
 */
return Migration::addColumns('marketplace_tokens', [
    'bound_domain'  => ['string', 'length' => 255, 'nullable' => true],
    'bound_ip'      => ['string', 'length' => 45,  'nullable' => true],
    'first_used_at' => ['timestamp', 'nullable' => true],
]);
