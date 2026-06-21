<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona license_revoked_at + license_domain em marketplace_subscriptions
 * e marketplace_order_items. Forma raw Builder usada por §26 — a migração
 * altera várias tabelas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_subscriptions') && ! $schema->hasColumn('marketplace_subscriptions', 'license_revoked_at')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->timestamp('license_revoked_at')->nullable()->after('license_key');
                $table->string('license_domain', 255)->nullable()->after('license_revoked_at');
            });
        }
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'license_revoked_at')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->timestamp('license_revoked_at')->nullable()->after('license_key');
                $table->string('license_domain', 255)->nullable()->after('license_revoked_at');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_subscriptions', 'license_revoked_at')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->dropColumn(['license_revoked_at', 'license_domain']);
            });
        }
        if ($schema->hasColumn('marketplace_order_items', 'license_revoked_at')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->dropColumn(['license_revoked_at', 'license_domain']);
            });
        }
    },
];
