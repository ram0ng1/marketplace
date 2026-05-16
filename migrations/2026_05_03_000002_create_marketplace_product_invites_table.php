<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_product_invites')) return;
        $schema->create('marketplace_product_invites', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('product_id');
            $t->string('token', 64);
            $t->unsignedInteger('created_by_user_id')->nullable();
            $t->unsignedInteger('max_uses')->default(1);
            $t->unsignedInteger('used_count')->default(0);
            $t->string('note', 255)->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('revoked_at')->nullable();
            $t->timestamps();

            $t->unique('token');
            $t->index(['product_id', 'revoked_at']);
            $t->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_product_invites');
    },
];
