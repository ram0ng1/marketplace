<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        $schema->create('marketplace_refund_requests', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('user_id');
            $t->unsignedInteger('order_id');
            $t->unsignedInteger('order_item_id')->nullable();
            $t->text('reason');
            $t->string('status', 20)->default('pending');
            $t->text('admin_response')->nullable();
            $t->decimal('refund_amount', 10, 2)->nullable();
            $t->string('stripe_refund_id')->nullable();
            $t->boolean('revoked_license')->default(false);
            $t->unsignedInteger('decided_by')->nullable();
            $t->timestamp('decided_at')->nullable();
            $t->timestamps();

            $t->index(['user_id', 'status']);
            $t->index(['status', 'created_at']);
            $t->index('order_id');
        });
    },

    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_refund_requests');
    },
];
