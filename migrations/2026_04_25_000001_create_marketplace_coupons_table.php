<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_coupons')) {
            $schema->create('marketplace_coupons', function (Blueprint $table) {
                $table->increments('id');
                $table->string('code', 60)->unique();
                // percent = desconto %, fixed = valor fixo na moeda da loja
                $table->enum('discount_type', ['percent', 'fixed'])->default('percent');
                $table->decimal('discount_value', 10, 2);
                // 0 = ilimitado
                $table->integer('max_redemptions')->unsigned()->default(0);
                $table->integer('times_redeemed')->unsigned()->default(0);
                // Só novos usuários (primeiro pedido do usuário)?
                $table->boolean('new_users_only')->default(false);
                // Stripe coupon id (mapeia 1:1 no Stripe)
                $table->string('stripe_coupon_id', 100)->nullable()->unique();
                // Janela de validade (UTC)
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
        // Cada pedido pode carregar o cupom aplicado (snapshot).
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
