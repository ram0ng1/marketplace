<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Token "magic link" de cada asset claimed — único, suficientemente
 * aleatório (32 bytes hex = 64 chars) pra ser inadivinhável. URL de
 * download do PDF/ingresso usa esse token (não o id do order_item),
 * funcionando como autenticação via posse (estilo confirmação de email).
 *
 * Backfill: assets já claimed na base ganham um token novo. Não-claimed
 * NÃO ganham — só ganham token quando alguém comprar (no AssetClaimer).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_digital_assets')) return;

        if (! $schema->hasColumn('marketplace_digital_assets', 'download_token')) {
            $schema->table('marketplace_digital_assets', function (Blueprint $table) {
                $table->string('download_token', 96)->nullable()->after('claimed_at');
            });
        }

        // Backfill: gera token pros assets já entregues.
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

        // Índice único — um token, um asset. NULLs permitidos (assets ainda
        // não claimed ficam sem token).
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
