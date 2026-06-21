<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Cria tabelas marketplace_license_domains, marketplace_license_telemetry
 * e marketplace_license_payloads, alem de adicionar colunas bound_domain/bound_ip/first_used_at
 * em marketplace_tokens. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_license_domains')) {
            $schema->create('marketplace_license_domains', function (Blueprint $table) {
                $table->id();
                $table->string('license_key', 100)->index();
                $table->string('domain', 255);
                $table->string('source', 20)->default('auto');
                $table->boolean('blocked')->default(false);
                $table->string('first_ip', 45)->nullable();
                $table->string('last_ip', 45)->nullable();
                $table->timestamp('first_seen_at')->nullable();
                $table->timestamp('last_seen_at')->nullable();
                $table->unsignedInteger('check_count')->default(0);
                $table->timestamps();

                $table->unique(['license_key', 'domain']);
            });
        }

        if (! $schema->hasTable('marketplace_license_telemetry')) {
            $schema->create('marketplace_license_telemetry', function (Blueprint $table) {
                $table->id();
                $table->string('license_key_hint', 16)->index();
                $table->string('domain', 255)->nullable();
                $table->string('ip', 45)->nullable();
                $table->string('user_agent', 512)->nullable();
                $table->string('php_version', 32)->nullable();
                $table->string('flarum_version', 32)->nullable();
                $table->string('package', 200)->nullable();
                $table->string('result', 32)->nullable();
                $table->timestamp('recorded_at')->useCurrent();

                // Nome explícito e curto: o auto-gerado
                // (flarum_marketplace_license_telemetry_license_key_hint_recorded_at_index,
                // 71 chars) estoura o limite de 64 do MySQL/MariaDB.
                $table->index(['license_key_hint', 'recorded_at'], 'mp_lt_hint_recorded_idx');
            });
        }

        if (! $schema->hasTable('marketplace_license_payloads')) {
            $schema->create('marketplace_license_payloads', function (Blueprint $table) {
                $table->id();
                $table->string('license_key', 100)->index();
                $table->string('package', 200);
                $table->string('domain', 255);
                $table->mediumText('payload_b64');
                $table->text('signature_b64');
                $table->timestamp('expires_at')->nullable()->index();
                $table->timestamps();

                $table->unique(['license_key', 'package', 'domain'], 'mp_lp_uniq');
            });
        }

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
        $schema->dropIfExists('marketplace_license_payloads');
        $schema->dropIfExists('marketplace_license_telemetry');
        $schema->dropIfExists('marketplace_license_domains');
        if ($schema->hasTable('marketplace_tokens')
            && $schema->hasColumn('marketplace_tokens', 'bound_domain')) {
            $schema->table('marketplace_tokens', function (Blueprint $table) {
                $table->dropColumn(['bound_domain', 'bound_ip', 'first_used_at']);
            });
        }
    },
];
