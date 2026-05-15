<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Camada 6 — bind do composer token a domínio+IP na primeira chamada.
 * (Migration anterior tinha o nome de tabela errado e pulou silenciosamente.)
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_tokens')
            && ! $schema->hasColumn('marketplace_tokens', 'bound_domain')) {
            $schema->table('marketplace_tokens', function (Blueprint $table) {
                $table->string('bound_domain', 255)->nullable()->after('user_id');
                $table->string('bound_ip', 45)->nullable()->after('bound_domain');
                $table->timestamp('first_used_at')->nullable()->after('bound_ip');
            });
        }
    },

    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_tokens')
            && $schema->hasColumn('marketplace_tokens', 'bound_domain')) {
            $schema->table('marketplace_tokens', function (Blueprint $table) {
                $table->dropColumn(['bound_domain', 'bound_ip', 'first_used_at']);
            });
        }
    },
];
