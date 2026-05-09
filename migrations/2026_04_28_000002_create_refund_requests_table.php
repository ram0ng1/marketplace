<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Solicitações de reembolso abertas pelo cliente.
 *
 * Fluxo:
 *   1. Cliente clica "Solicitar reembolso" no /my/orders/{id} (pedido pago,
 *      dentro da janela). Insere reason. status=pending.
 *   2. Admin vê a fila em /admin → Pedidos → Reembolsos.
 *   3. Admin Aprova → opcionalmente dispara Stripe refund + revoga licença
 *      ligada (se houver). status=approved, decided_at, decided_by.
 *   4. Admin Recusa → preenche admin_response explicando o motivo.
 *
 * order_item_id é nullable: cliente pode pedir reembolso do PEDIDO inteiro
 * (sem item específico) ou de um item particular (ex: 1 produto digital
 * de um carrinho com 3 itens).
 */
return [
    'up' => function (Builder $schema) {
        $schema->create('marketplace_refund_requests', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('user_id');
            $t->unsignedInteger('order_id');
            $t->unsignedInteger('order_item_id')->nullable();
            $t->text('reason');
            $t->string('status', 20)->default('pending');     // pending | approved | denied | cancelled
            $t->text('admin_response')->nullable();
            $t->decimal('refund_amount', 10, 2)->nullable();   // valor efetivamente devolvido
            $t->string('stripe_refund_id')->nullable();        // ID da operação Stripe se aprovado
            $t->boolean('revoked_license')->default(false);    // marcado se aprovação também revogou
            $t->unsignedInteger('decided_by')->nullable();     // user_id do admin que decidiu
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
