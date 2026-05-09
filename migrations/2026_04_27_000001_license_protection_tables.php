<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Camadas 1, 5, 6 da estratégia anti-pirataria.
 *
 * - marketplace_license_domains: até N domínios autorizados por licença
 *   (substitui o `license_domain` único). Cada chamada bem-sucedida do
 *   /license/check tenta inserir o domínio (se não bater limite).
 * - marketplace_license_telemetry: log append-only de cada chamada — IP,
 *   user-agent, versões. Alimenta o painel "Anomalias" e a heurística de
 *   auto-revoke.
 * - marketplace_license_payloads: cache server-side do payload assinado
 *   por (license_key, package, domain). Evita reassinar a cada call.
 * - marketplace_composer_tokens: extensão do PackageRegistry para vincular
 *   token → domínio na primeira chamada (Camada 6).
 */
return [
    'up' => function (Builder $schema) {
        // ─────────────────────────────────────────────────────────────
        // 1. Domínios autorizados (multi-domain, até 3 por padrão)
        // ─────────────────────────────────────────────────────────────
        if (! $schema->hasTable('marketplace_license_domains')) {
            $schema->create('marketplace_license_domains', function (Blueprint $table) {
                $table->id();
                $table->string('license_key', 100)->index();
                $table->string('domain', 255);
                // Origem: 'auto' (inserido pelo /check) | 'admin' (whitelist manual)
                $table->enum('source', ['auto', 'admin'])->default('auto');
                // Bloqueado pelo admin: bloqueia mas mantém histórico (não delete).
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

        // ─────────────────────────────────────────────────────────────
        // 2. Telemetria (append-only) — auditoria + anomaly detection
        // ─────────────────────────────────────────────────────────────
        if (! $schema->hasTable('marketplace_license_telemetry')) {
            $schema->create('marketplace_license_telemetry', function (Blueprint $table) {
                $table->id();
                $table->string('license_key_hint', 16)->index(); // hash(key,12)
                $table->string('domain', 255)->nullable();
                $table->string('ip', 45)->nullable();
                $table->string('user_agent', 512)->nullable();
                $table->string('php_version', 32)->nullable();
                $table->string('flarum_version', 32)->nullable();
                $table->string('package', 200)->nullable();
                // 'ok' | 'domain_mismatch' | 'revoked' | 'not_found' | 'rate_limited' | 'tamper_signal'
                $table->string('result', 32)->nullable();
                $table->timestamp('recorded_at')->useCurrent();

                $table->index(['license_key_hint', 'recorded_at']);
            });
        }

        // ─────────────────────────────────────────────────────────────
        // 3. Cache de payloads assinados (Camada 1)
        // ─────────────────────────────────────────────────────────────
        if (! $schema->hasTable('marketplace_license_payloads')) {
            $schema->create('marketplace_license_payloads', function (Blueprint $table) {
                $table->id();
                $table->string('license_key', 100)->index();
                $table->string('package', 200);
                $table->string('domain', 255);
                $table->mediumText('payload_b64');     // payload JSON+blob serializado, base64
                $table->text('signature_b64');         // assinatura Ed25519 hex/base64
                $table->timestamp('expires_at')->nullable()->index();
                $table->timestamps();

                $table->unique(['license_key', 'package', 'domain'], 'mp_lp_uniq');
            });
        }

        // ─────────────────────────────────────────────────────────────
        // 4. Composer tokens — domínio fixado na 1ª chamada (Camada 6)
        // ─────────────────────────────────────────────────────────────
        if ($schema->hasTable('marketplace_tokens')
            && ! $schema->hasColumn('marketplace_tokens', 'bound_domain')) {
            $schema->table('marketplace_tokens', function (Blueprint $table) {
                $table->string('bound_domain', 255)->nullable()->after('user_id');
                $table->string('bound_ip', 45)->nullable()->after('bound_domain');
                $table->timestamp('first_used_at')->nullable()->after('bound_ip');
            });
        }

        // ─────────────────────────────────────────────────────────────
        // 5. Settings: max_domains por licença (default 3)
        // ─────────────────────────────────────────────────────────────
        // (settings ficam em flarum_settings via SettingsRepositoryInterface,
        // não precisa de migration — defaults no extend.php)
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
