<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Fase 4 das automações de plano. Adiciona as colunas das três automações de
 * ativação (lembrete de expiração, discussão de boas-vindas, DM de boas-vindas).
 *
 * Em marketplace_products:
 * - plan_expiry_reminder_days: N dias antes de current_period_end em que o
 *   assinante recebe o lembrete (in-app + e-mail) e o webhook `expiring_soon`.
 *   NULL = sem lembrete (comportamento dos planos existentes preservado).
 * - plan_welcome_discussion / plan_welcome_title / plan_welcome_body /
 *   plan_welcome_tag_id: discussão pública de boas-vindas criada na ativação.
 *   O toggle desligado (0) por padrão; título/corpo nullable; tag_id opcional
 *   (com flarum/tags instalado a tag vira a tag primária da discussão).
 * - plan_welcome_dm: corpo da mensagem privada (byobu) de boas-vindas. NULL =
 *   sem DM. Só tem efeito quando fof/byobu está instalado.
 *
 * Em marketplace_subscriptions:
 * - plan_expiry_reminded_period_end: guarda o current_period_end do ciclo em que
 *   o lembrete já foi enviado. O comando só lembra quando este valor difere do
 *   current_period_end atual — assim o lembrete se re-arma sozinho na renovação,
 *   sem reusar last_reminder_at (que o SendRemindersCommand já usa para a dunning
 *   de renovação por e-mail, com janela de 2 dias).
 *
 * Idempotente (§26): cada coluna é checada antes de criar; down só remove o que
 * existe.
 */
return [
    'up' => function (Builder $schema) {
        $productColumns = [
            'plan_expiry_reminder_days' => function (Blueprint $table) {
                $table->integer('plan_expiry_reminder_days')->nullable()->after('plan_email_body');
            },
            'plan_welcome_discussion' => function (Blueprint $table) {
                $table->boolean('plan_welcome_discussion')->default(false)->after('plan_expiry_reminder_days');
            },
            'plan_welcome_title' => function (Blueprint $table) {
                $table->string('plan_welcome_title')->nullable()->after('plan_welcome_discussion');
            },
            'plan_welcome_body' => function (Blueprint $table) {
                $table->text('plan_welcome_body')->nullable()->after('plan_welcome_title');
            },
            'plan_welcome_tag_id' => function (Blueprint $table) {
                $table->integer('plan_welcome_tag_id')->nullable()->after('plan_welcome_body');
            },
            'plan_welcome_dm' => function (Blueprint $table) {
                $table->text('plan_welcome_dm')->nullable()->after('plan_welcome_tag_id');
            },
        ];
        foreach ($productColumns as $column => $definition) {
            if (! $schema->hasColumn('marketplace_products', $column)) {
                $schema->table('marketplace_products', $definition);
            }
        }

        if (! $schema->hasColumn('marketplace_subscriptions', 'plan_expiry_reminded_period_end')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->timestamp('plan_expiry_reminded_period_end')->nullable()->after('expired_notified_at');
            });
        }
    },
    'down' => function (Builder $schema) {
        $productColumns = [
            'plan_expiry_reminder_days',
            'plan_welcome_discussion',
            'plan_welcome_title',
            'plan_welcome_body',
            'plan_welcome_tag_id',
            'plan_welcome_dm',
        ];
        foreach ($productColumns as $column) {
            if ($schema->hasColumn('marketplace_products', $column)) {
                $schema->table('marketplace_products', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }

        if ($schema->hasColumn('marketplace_subscriptions', 'plan_expiry_reminded_period_end')) {
            $schema->table('marketplace_subscriptions', function (Blueprint $table) {
                $table->dropColumn('plan_expiry_reminded_period_end');
            });
        }
    },
];
