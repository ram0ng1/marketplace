<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Gift cards (vale-presente): saldo pre-pago comprado por um usuario e resgatado
 * no checkout. A compra sai por uma Stripe Session dedicada (metadata
 * gift_card_id), fora da maquina de Order; o resgate reduz o total do pedido e
 * decrementa o saldo de forma atomica no pagamento, com auditoria idempotente
 * em marketplace_gift_card_redemptions.
 *
 * Forma raw Builder por §26: cria duas tabelas e altera marketplace_orders de
 * forma idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_gift_cards')) {
            $schema->create('marketplace_gift_cards', function (Blueprint $table) {
                $table->increments('id');
                $table->string('code', 40)->unique();
                $table->string('currency', 3);
                $table->decimal('initial_amount', 10, 2);
                $table->decimal('balance', 10, 2)->default(0);
                $table->string('status', 20)->default('pending');
                $table->integer('purchaser_id')->unsigned()->nullable();
                $table->string('recipient_email')->nullable();
                $table->string('recipient_name')->nullable();
                $table->text('message')->nullable();
                $table->string('stripe_session_id', 100)->nullable();
                $table->timestamp('delivered_at')->nullable();
                $table->timestamp('activated_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->timestamps();

                $table->index('purchaser_id');
                $table->index('status');
                $table->foreign('purchaser_id')->references('id')->on('users')->onDelete('set null');
            });
        }
        if (! $schema->hasTable('marketplace_gift_card_redemptions')) {
            $schema->create('marketplace_gift_card_redemptions', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('gift_card_id')->unsigned();
                $table->integer('order_id')->unsigned();
                $table->decimal('amount', 10, 2);
                $table->timestamp('created_at')->nullable();

                // Nomes explícitos e curtos: o nome auto com o prefixo de tabela
                // do host (ex.: flarum_) estoura o limite de 64 chars do MySQL.
                $table->unique(['gift_card_id', 'order_id'], 'mp_gc_redeem_gc_order_uq');
                $table->index('order_id');
                $table->foreign('gift_card_id', 'mp_gc_redeem_gc_fk')->references('id')->on('marketplace_gift_cards')->onDelete('cascade');
                $table->foreign('order_id', 'mp_gc_redeem_order_fk')->references('id')->on('marketplace_orders')->onDelete('cascade');
            });
        }
        if ($schema->hasTable('marketplace_orders') && ! $schema->hasColumn('marketplace_orders', 'gift_card_code')) {
            $schema->table('marketplace_orders', function (Blueprint $t) {
                $t->string('gift_card_code', 40)->nullable()->after('coupon_seller_id');
                $t->decimal('gift_applied', 10, 2)->default(0)->after('gift_card_code');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_orders')) {
            $schema->table('marketplace_orders', function (Blueprint $t) use ($schema) {
                if ($schema->hasColumn('marketplace_orders', 'gift_card_code')) $t->dropColumn('gift_card_code');
                if ($schema->hasColumn('marketplace_orders', 'gift_applied')) $t->dropColumn('gift_applied');
            });
        }
        $schema->dropIfExists('marketplace_gift_card_redemptions');
        $schema->dropIfExists('marketplace_gift_cards');
    },
];
