<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona is_open_source em marketplace_products e version/changelog/version_updated_at
 * em marketplace_digital_products. Forma raw Builder usada por §26 — a migração
 * altera várias tabelas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'is_open_source')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('is_open_source')->default(false)->after('active');
            });
        }
        if ($schema->hasTable('marketplace_digital_products')) {
            $schema->table('marketplace_digital_products', function (Blueprint $table) use ($schema) {
                if (! $schema->hasColumn('marketplace_digital_products', 'version')) {
                    $table->string('version', 40)->nullable()->after('download_limit');
                }
                if (! $schema->hasColumn('marketplace_digital_products', 'changelog')) {
                    $table->text('changelog')->nullable()->after('version');
                }
                if (! $schema->hasColumn('marketplace_digital_products', 'version_updated_at')) {
                    $table->timestamp('version_updated_at')->nullable()->after('changelog');
                }
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'is_open_source')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn('is_open_source');
            });
        }
        if ($schema->hasTable('marketplace_digital_products')) {
            $schema->table('marketplace_digital_products', function (Blueprint $table) use ($schema) {
                $cols = [];
                foreach (['version', 'changelog', 'version_updated_at'] as $c) {
                    if ($schema->hasColumn('marketplace_digital_products', $c)) $cols[] = $c;
                }
                if ($cols) $table->dropColumn($cols);
            });
        }
    },
];
