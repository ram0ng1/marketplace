<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Cria marketplace_coupons + marketplace_coupon_redemptions e adiciona
 * colunas coupon_code/discount_total em marketplace_orders. Forma raw Builder usada por §26 — a migração
 * cria tabela + altera tabelas correlatas
 * atomicamente, padrão que `Flarum\Database\Migration` helpers não expressam
 * (cada helper opera em UMA tabela por chamada).
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) {
            $schema->create('marketplace_coupons', function (Blueprint $table) {
                $table->increments('id');
                $table->string('code', 60)->unique();
                $table->string('discount_type', 20)->default('percent');
                $table->decimal('discount_value', 10, 2);
                $table->integer('max_redemptions')->unsigned()->default(0);
                $table->integer('times_redeemed')->unsigned()->default(0);
                $table->boolean('new_users_only')->default(false);
                $table->string('stripe_coupon_id', 100)->nullable()->unique();
                $table->timestamp('starts_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->boolean('active')->default(true);
                $table->timestamps();
            });
        }
        if (! $schema->hasTable('marketplace_coupon_redemptions')) {
            $schema->create('marketplace_coupon_redemptions', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('coupon_id')->unsigned();
                $table->integer('order_id')->unsigned();
                $table->integer('user_id')->unsigned()->nullable();
                $table->decimal('discount_amount', 10, 2);
                $table->timestamp('created_at')->nullable();

                $table->foreign('coupon_id')->references('id')->on('marketplace_coupons')->onDelete('cascade');
                $table->foreign('order_id')->references('id')->on('marketplace_orders')->onDelete('cascade');
                $table->index('user_id');
            });
        }
        if ($schema->hasTable('marketplace_orders') && ! $schema->hasColumn('marketplace_orders', 'coupon_code')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->string('coupon_code', 60)->nullable()->after('currency');
                $t->decimal('discount_total', 10, 2)->default(0)->after('coupon_code');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_orders')) {
            $schema->table('marketplace_orders', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_orders', 'coupon_code'))   $t->dropColumn('coupon_code');
                if ($schema->hasColumn('marketplace_orders', 'discount_total')) $t->dropColumn('discount_total');
            });
        }
        $schema->dropIfExists('marketplace_coupon_redemptions');
        $schema->dropIfExists('marketplace_coupons');
    },
];
