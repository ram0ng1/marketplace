<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * prompt_at_checkout: marca fields que devem ser preenchidos pelo CLIENTE
 * no checkout (ex.: domínio desejado, nome do servidor, handle do Discord).
 *
 * Quando true, o field aparece numa seção do checkout para o cliente preencher,
 * e fica read-only no painel admin. Quando false (default), comportamento atual:
 * admin preenche depois do pagamento.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && ! $schema->hasColumn('marketplace_activation_fields', 'prompt_at_checkout')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->boolean('prompt_at_checkout')->default(false)->after('required');
            });
        }
    },

    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_activation_fields')
            && $schema->hasColumn('marketplace_activation_fields', 'prompt_at_checkout')) {
            $schema->table('marketplace_activation_fields', function (Blueprint $table) {
                $table->dropColumn('prompt_at_checkout');
            });
        }
    },
];
