<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Bump (subir anúncio) e vínculo com discussão do fórum. `bumped_at` reordena a
 * listagem pública (o produto sobe ao topo); `discussion_id` liga o produto a
 * uma discussão que também flutua ao dar bump. Backfill de bumped_at = created_at
 * para os produtos existentes já entrarem na ordenação. Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        $schema->table('marketplace_products', function (Blueprint $t) use ($schema) {
            if (! $schema->hasColumn('marketplace_products', 'bumped_at')) {
                $t->dateTime('bumped_at')->nullable()->index();
            }
            if (! $schema->hasColumn('marketplace_products', 'discussion_id')) {
                $t->unsignedInteger('discussion_id')->nullable()->index();
            }
        });

        // Backfill: produtos existentes entram na ordenação com bumped_at =
        // created_at; created_at pode ser NULL (Product tinha $timestamps=false),
        // então cai para o horário atual. COALESCE é portável (MySQL/PG/SQLite).
        $conn = $schema->getConnection();
        $conn->table('marketplace_products')
            ->whereNull('bumped_at')
            ->update(['bumped_at' => $conn->raw('COALESCE(created_at, CURRENT_TIMESTAMP)')]);
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        $schema->table('marketplace_products', function (Blueprint $t) use ($schema) {
            if ($schema->hasColumn('marketplace_products', 'bumped_at')) {
                $t->dropColumn('bumped_at');
            }
            if ($schema->hasColumn('marketplace_products', 'discussion_id')) {
                $t->dropColumn('discussion_id');
            }
        });
    },
];
