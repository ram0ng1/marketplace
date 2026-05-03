<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Invite links / grants para produtos privados.
 *
 * Cada row é um token único compartilhável que, ao ser claimed por um
 * usuário, materializa um Order com payment_method='grant' (total=0).
 * O Order resultante contém o license_key e dispara todo o pipeline
 * Composer existente (packages.json, composer download, /license/check).
 *
 *   max_uses = 0   → ilimitado (caso "link público pra parceiros")
 *   max_uses = 1   → link único (caso "cliente Acme")
 *   expires_at     → opcional, janela de validade
 *   revoked_at     → soft kill (admin revoga sem perder histórico)
 *
 * Token plaintext: precisa ser reexibido no admin (admin perde a URL e
 * cliente pediu de novo). Mitigado por revoke + expires + max_uses.
 */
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
