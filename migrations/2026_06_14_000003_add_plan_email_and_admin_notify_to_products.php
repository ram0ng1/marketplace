<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Fase 2 das automações de plano. Adiciona três colunas a marketplace_products:
 *
 * - plan_email_subject / plan_email_body: e-mail de boas-vindas customizado por
 *   plano. Quando preenchidos, substituem o texto padrão do e-mail de ativação
 *   (o alerta in-app permanece o texto curto padrão). Nullable: vazio = usa o
 *   padrão localizado.
 * - plan_notify_admin: toggle que avisa a equipe (admins + vendedor do produto,
 *   se houver) quando alguém ganha o plano. Desligado por padrão (0) para
 *   preservar o comportamento dos planos existentes.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasColumn('marketplace_products', 'plan_email_subject')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('plan_email_subject')->nullable()->after('plan_notify');
            });
        }
        if (! $schema->hasColumn('marketplace_products', 'plan_email_body')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->text('plan_email_body')->nullable()->after('plan_email_subject');
            });
        }
        if (! $schema->hasColumn('marketplace_products', 'plan_notify_admin')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->boolean('plan_notify_admin')->default(false)->after('plan_email_body');
            });
        }
    },
    'down' => function (Builder $schema) {
        foreach (['plan_email_subject', 'plan_email_body', 'plan_notify_admin'] as $column) {
            if ($schema->hasColumn('marketplace_products', $column)) {
                $schema->table('marketplace_products', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }
    },
];
