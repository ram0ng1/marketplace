<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Camada 6 — bind do composer token a domínio+IP na primeira chamada.
 *
 * A 000001 (license_protection_tables) já adiciona estas mesmas colunas em
 * marketplace_tokens, com guarda. Aqui repetimos de forma idempotente para
 * instalações legadas onde a 000001 pulou (tinha o nome de tabela errado num
 * release antigo). Sem a guarda `hasColumn`, um install limpo — ou um re-enable
 * sobre base parcialmente migrada — estoura com "Duplicate column 'bound_domain'".
 * Forma raw Builder usada por §26: `Migration::addColumns` não checa existência.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_tokens')) {
            return;
        }

        $add = [];
        if (! $schema->hasColumn('marketplace_tokens', 'bound_domain')) {
            $add[] = fn (Blueprint $t) => $t->string('bound_domain', 255)->nullable();
        }
        if (! $schema->hasColumn('marketplace_tokens', 'bound_ip')) {
            $add[] = fn (Blueprint $t) => $t->string('bound_ip', 45)->nullable();
        }
        if (! $schema->hasColumn('marketplace_tokens', 'first_used_at')) {
            $add[] = fn (Blueprint $t) => $t->timestamp('first_used_at')->nullable();
        }

        if ($add === []) {
            return;
        }

        $schema->table('marketplace_tokens', function (Blueprint $table) use ($add) {
            foreach ($add as $apply) {
                $apply($table);
            }
        });
    },
    'down' => function (Builder $schema) {
        // Sem down: a 000001 é a dona destas colunas. Reverter aqui derrubaria
        // colunas que outra migration declara — deixa a 000001 cuidar do rollback.
    },
];
