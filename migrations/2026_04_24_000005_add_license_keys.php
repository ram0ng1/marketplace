<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona license_key + last_checked_at em marketplace_subscriptions e
 * marketplace_order_items, com índice único em cada uma. Forma raw Builder usada por §26 — a migração
 * altera várias tabelas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_subscriptions') && ! $schema->hasColumn('marketplace_subscriptions', 'license_key')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->string('license_key', 80)->unique()->nullable()->after('stripe_price_id');
                $table->timestamp('last_checked_at')->nullable();
            });
        }
        if ($schema->hasTable('marketplace_order_items') && ! $schema->hasColumn('marketplace_order_items', 'license_key')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->string('license_key', 80)->unique()->nullable()->after('download_limit');
                $table->timestamp('last_checked_at')->nullable();
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasColumn('marketplace_subscriptions', 'license_key')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->dropUnique(['license_key']);
                $table->dropColumn(['license_key', 'last_checked_at']);
            });
        }
        if ($schema->hasColumn('marketplace_order_items', 'license_key')) {
            $schema->table('marketplace_order_items', function (Blueprint $table) {
                $table->dropUnique(['license_key']);
                $table->dropColumn(['license_key', 'last_checked_at']);
            });
        }
    },
];
