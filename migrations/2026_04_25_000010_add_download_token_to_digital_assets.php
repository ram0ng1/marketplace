<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna download_token em marketplace_digital_assets, faz backfill
 * dos tokens existentes e cria índice único associado. Forma raw Builder usada por §26 — a migração
 * combina ADD COLUMN com índice
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;

        if (! $schema->hasColumn('marketplace_digital_assets', 'download_token')) {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->string('download_token', 96)->nullable()->after('claimed_at');
            });
        }

        $db = $schema->getConnection();
        $rows = $db->table('marketplace_digital_assets')
            ->whereNotNull('claimed_by_order_item_id')
            ->whereNull('download_token')
            ->pluck('id');
        foreach ($rows as $id) {
            $db->table('marketplace_digital_assets')
                ->where('id', $id)
                ->update(['download_token' => bin2hex(random_bytes(32))]);
        }

        try {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->unique('download_token', 'mp_assets_token_unique');
            });
        } catch (\Throwable) {}
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;
        try {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->dropUnique('mp_assets_token_unique');
            });
        } catch (\Throwable) {}
        if ($schema->hasColumn('marketplace_digital_assets', 'download_token')) {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->dropColumn('download_token');
            });
        }
    },
];
