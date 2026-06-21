<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona coluna expires_at em marketplace_order_items com índice composto
 * idx_oi_expires (expires_at, license_revoked_at). Forma raw Builder usada por §26 — a migração
 * combina ADD COLUMN com índice
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->timestamp('expires_at')->nullable()->after('license_revoked_at');
            $t->index(['expires_at', 'license_revoked_at'], 'idx_oi_expires');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_order_items')) return;
        $schema->table('marketplace_order_items', function (Blueprint $t) {
            $t->dropIndex('idx_oi_expires');
            $t->dropColumn('expires_at');
        });
    },
];
