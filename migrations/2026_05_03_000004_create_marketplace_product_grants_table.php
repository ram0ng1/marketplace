<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * "Permissão de visualizar/comprar" em produto privado pago.
 *
 * Quando um produto privado é GRATUITO (is_open_source ou price=0), o claim
 * do invite cria diretamente uma Order $0 com payment_method='grant' — não
 * usa esta tabela. O cliente já fica com licença ativa imediatamente.
 *
 * Quando o produto é PAGO, o claim só registra a permissão aqui — o user
 * ainda passa pelo fluxo normal de checkout/Stripe e paga. Sem essa tabela,
 * o convidado perderia a visibilidade se saísse da página antes de comprar.
 *
 * Admin grant direto segue a mesma lógica: produto grátis → Order $0;
 * produto pago → ProductGrant.
 */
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

            // 1 grant por (produto, user). Reclamar 2x ou admin liberar 2x
            // = idempotente (vira UPDATE no expires_at se necessário).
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
