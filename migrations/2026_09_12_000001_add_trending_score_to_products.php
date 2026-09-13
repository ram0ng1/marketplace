<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;
use Ramon\Marketplace\Service\Product\TrendingScoreRefresher;

/**
 * Pontuação "em alta" materializada. `?sort=trending` deixa de avaliar uma
 * subquery correlacionada por linha e passa a ordenar por esta coluna, que o
 * comando agendado marketplace:refresh-trending mantém (janela de 30 dias).
 * Índice composto casa o ORDER BY (trending_score DESC, created_at DESC).
 * Backfill imediato para a loja não nascer com a ordenação zerada. Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if (! $schema->hasColumn('marketplace_products', 'trending_score')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->unsignedInteger('trending_score')->default(0);
                $t->index(['trending_score', 'created_at'], 'mp_products_trending_idx');
            });
        }
        if ($schema->hasTable('marketplace_order_items') && $schema->hasTable('marketplace_orders')) {
            (new TrendingScoreRefresher($schema->getConnection()))->refresh();
        }
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_products')) {
            return;
        }
        if ($schema->hasColumn('marketplace_products', 'trending_score')) {
            $schema->table('marketplace_products', function (Blueprint $t) {
                $t->dropIndex('mp_products_trending_idx');
                $t->dropColumn('trending_score');
            });
        }
    },
];
