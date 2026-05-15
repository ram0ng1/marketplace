<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_orders')) return;
        $schema->create('marketplace_orders', function (Blueprint $table) {
            $table->increments('id');
            $table->integer('user_id')->unsigned()->nullable();
            $table->string('reference', 40)->unique();

            // Billing / shipping
            $table->string('full_name', 120)->nullable();
            $table->string('email', 160)->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('address1', 200)->nullable();
            $table->string('address2', 200)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('postcode', 30)->nullable();
            $table->string('country', 100)->nullable();
            $table->text('notes')->nullable();

            // Totals
            $table->string('currency', 3)->default('BRL');
            $table->decimal('subtotal', 10, 2)->default(0);
            $table->decimal('shipping_cost', 10, 2)->default(0);
            $table->decimal('total', 10, 2)->default(0);

            // Payment
            $table->string('payment_method', 40)->default('stripe');
            $table->string('payment_status', 30)->default('pending');
            $table->string('stripe_session_id', 255)->nullable();
            $table->string('stripe_payment_intent', 255)->nullable();
            $table->string('last_webhook_event_id', 100)->nullable();

            // Fulfilment
            $table->string('status', 30)->default('Pending');
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();

            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');
            $table->index('status');
            $table->index('payment_status');
            $table->index('user_id');
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_orders');
    },
];
