<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Adiciona billing_cycle/stripe_price_id em marketplace_products e cria
 * a tabela marketplace_subscriptions com FKs e índices compostos. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_products') && ! $schema->hasColumn('marketplace_products', 'billing_cycle')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->string('billing_cycle', 20)->default('one_time')->after('is_open_source');
                $table->string('stripe_price_id', 120)->nullable()->after('billing_cycle');
            });
        }

        if (! $schema->hasTable('marketplace_subscriptions')) {
            $schema->create('marketplace_subscriptions', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('user_id')->unsigned();
                $table->integer('product_id')->unsigned();
                $table->integer('order_id')->unsigned()->nullable();
                $table->string('stripe_subscription_id', 120)->nullable()->unique();
                $table->string('stripe_customer_id', 120)->nullable();
                $table->string('stripe_price_id', 120)->nullable();
                $table->string('status', 30)->default('incomplete');
                $table->boolean('cancel_at_period_end')->default(false);
                $table->timestamp('current_period_start')->nullable();
                $table->timestamp('current_period_end')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('ended_at')->nullable();
                $table->text('last_error')->nullable();
                $table->timestamps();

                $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
                $table->foreign('product_id')->references('id')->on('marketplace_products');
                $table->index(['user_id', 'status']);
                $table->index(['product_id', 'status']);
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_subscriptions');
        if ($schema->hasTable('marketplace_products') && $schema->hasColumn('marketplace_products', 'billing_cycle')) {
            $schema->table('marketplace_products', function (Blueprint $table) {
                $table->dropColumn(['billing_cycle', 'stripe_price_id']);
            });
        }
    },
];
