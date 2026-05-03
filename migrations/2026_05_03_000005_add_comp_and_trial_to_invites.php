<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Capacidades adicionais do invite link:
 *
 *  - comp: ignora o preço do produto e cria um Order $0 (presentear).
 *    Útil pra "dar de graça mesmo sendo R$99". Sem isso, invite em produto
 *    pago só libera permissão de comprar.
 *
 *  - trial_days: período de teste em dias. Quando >0, claim cria Order $0
 *    com OrderItem.expires_at = now()+N (revogação agendada via cron) +
 *    ProductGrant que NÃO expira (pra cliente continuar visualizando após
 *    o trial pra eventualmente comprar). Composer/digital com license_key
 *    funciona normalmente durante o trial; após expirar, license é
 *    revogada pelo SyncLicensesCommand.
 *
 * Os dois são exclusivos no UX (admin escolhe um ou outro), mas não há
 * constraint DB — se ambos vierem, comp ganha (vira presente perpétuo).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;
        $schema->table('marketplace_product_invites', function (Blueprint $t) {
            $t->boolean('comp')->default(false)->after('used_count');
            $t->unsignedSmallInteger('trial_days')->default(0)->after('comp');
        });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_product_invites')) return;
        $schema->table('marketplace_product_invites', function (Blueprint $t) {
            $t->dropColumn(['comp', 'trial_days']);
        });
    },
];
