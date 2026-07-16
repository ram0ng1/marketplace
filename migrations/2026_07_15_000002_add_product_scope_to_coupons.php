<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Restrição por produto nos cupons. Adiciona:
 *   - `product_scope` ('all' | 'include' | 'exclude'), default 'all' (legado).
 *   - `product_ids` (JSON) com os ids dos produtos selecionados.
 *
 * O desconto passa a incidir só nos itens ELEGÍVEIS do carrinho: include = só
 * os selecionados; exclude = todos menos os selecionados; all = carrinho
 * inteiro (comportamento anterior). Forma raw Builder + checagem explícita de
 * coluna por §26 (idempotente).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_coupons') && ! $schema->hasColumn('marketplace_coupons', 'product_scope')) {
            $schema->table('marketplace_coupons', function (Blueprint $t) {
                $t->string('product_scope', 16)->default('all')->after('discount_value');
                $t->json('product_ids')->nullable()->after('product_scope');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_coupons') && $schema->hasColumn('marketplace_coupons', 'product_scope')) {
            $schema->table('marketplace_coupons', function (Blueprint $t) {
                $t->dropColumn(['product_scope', 'product_ids']);
            });
        }
    },
];
