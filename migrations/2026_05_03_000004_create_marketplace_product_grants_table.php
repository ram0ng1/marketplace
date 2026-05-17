<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_product_grants')) return;
        $schema->create('marketplace_product_grants', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('product_id');
            $t->unsignedInteger('user_id');
            $t->unsignedInteger('invite_id')->nullable();
            $t->unsignedInteger('granted_by_user_id')->nullable();
            $t->text('note')->nullable();
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('revoked_at')->nullable();
            $t->unsignedInteger('revoked_by_user_id')->nullable();
            $t->timestamps();

            $t->unique(['product_id', 'user_id']);
            $t->index(['user_id', 'revoked_at']);
            $t->index(['product_id', 'revoked_at']);

            $t->foreign('product_id')->references('id')->on('marketplace_products')->onDelete('cascade');
            $t->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $t->foreign('invite_id')->references('id')->on('marketplace_product_invites')->onDelete('set null');
        });
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_product_grants');
    },
];
