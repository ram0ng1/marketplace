<?php

use Illuminate\Database\Schema\Builder;

/**
 * Reconcilia `marketplace_coupons.times_redeemed` com o COUNT(*) real de
 * `marketplace_coupon_redemptions` por `coupon_id`.
 *
 * Por que: antes do patch F-2 (CouponService::recordRedemption — CLAUDE.md
 * §38.4), o incremento do counter era um read-modify-write fora de transação
 * (`$coupon->increment('times_redeemed')`), o que permitia race entre webhooks
 * concorrentes resultando em `times_redeemed < COUNT(*)` (subcontagem) ou,
 * em cenários de retry duplicado pré-idempotência por order_id,
 * `times_redeemed > COUNT(*)` (sobrecontagem). O patch F-2 corrige o caminho
 * novo; esta migration corrige o histórico, alinhando o counter ao número de
 * rows registradas em `coupon_redemptions` (que tem unique `(coupon_id,
 * order_id)` e é a fonte da verdade).
 *
 * Após esta reconciliação:
 *  - `times_redeemed == COUNT(*)` para todos os cupons.
 *  - Cupons com `max_redemptions > 0` que estavam drifted pra mais voltam a
 *    poder ser usados (até atingirem o limite real).
 *  - Cupons drifted pra menos param de aceitar redemptions além do limite.
 *
 * Idempotente: a query é um UPDATE de igualdade — rodar de novo é no-op
 * quando o estado já está consistente.
 *
 * Sem rollback útil — não temos como reproduzir o estado pré-reconciliação
 * (que era, por definição, inconsistente).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) return;
        if (! $schema->hasTable('marketplace_coupon_redemptions')) return;

        $db     = $schema->getConnection();
        // db.prefix pode estar setado (forums com `flarum_` etc); raw SQL
        // precisa do prefix explícito porque o Query Builder não aplica
        // automaticamente em statement() literais.
        $prefix = $db->getTablePrefix();
        $cTable = $prefix . 'marketplace_coupons';
        $rTable = $prefix . 'marketplace_coupon_redemptions';

        // Correlated subquery funciona em MySQL 8+, MariaDB 10.5+, PostgreSQL
        // e SQLite — todos os engines suportados pelo Flarum v2. COALESCE
        // garante que cupons sem nenhuma redemption ficam com 0 em vez de
        // NULL (caso o LEFT JOIN implícito retorne nada).
        $db->statement(
            "UPDATE {$cTable} SET times_redeemed = COALESCE("
            . "(SELECT COUNT(*) FROM {$rTable} "
            . "WHERE {$rTable}.coupon_id = {$cTable}.id)"
            . ", 0)"
        );
    },
    'down' => function () {
        // Não há rollback útil — o estado pré-fix era inconsistente por design.
    },
];
