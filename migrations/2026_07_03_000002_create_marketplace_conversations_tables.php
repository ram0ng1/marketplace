<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Chat de suporte comprador-vendedor. Uma conversa por par (comprador, loja),
 * com contadores de não-lidas por lado para o selo da lista, e as mensagens
 * numa tabela filha com cascade.
 *
 * Forma raw Builder por §26: cria duas tabelas correlatas com FKs de forma
 * idempotente (guard de hasTable), padrão que os helpers de uma tabela por
 * chamada não expressam.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_conversations')) {
            $schema->create('marketplace_conversations', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('buyer_id')->unsigned();
                $table->integer('seller_id')->unsigned();
                $table->timestamp('last_message_at')->nullable();
                $table->integer('buyer_unread')->unsigned()->default(0);
                $table->integer('seller_unread')->unsigned()->default(0);
                $table->timestamps();

                $table->unique(['buyer_id', 'seller_id']);
                $table->index('seller_id');
                $table->foreign('buyer_id')->references('id')->on('users')->onDelete('cascade');
                $table->foreign('seller_id')->references('id')->on('marketplace_sellers')->onDelete('cascade');
            });
        }
        if (! $schema->hasTable('marketplace_conversation_messages')) {
            $schema->create('marketplace_conversation_messages', function (Blueprint $table) {
                $table->increments('id');
                $table->integer('conversation_id')->unsigned();
                $table->integer('sender_id')->unsigned();
                $table->text('body');
                $table->timestamps();

                // Nome explícito e curto: o nome auto (tabela+colunas+_index) com
                // o prefixo de tabela do host (ex.: flarum_) estoura o limite de
                // 64 chars de identificador do MySQL. Ver CLAUDE.md §26.
                $table->index(['conversation_id', 'id'], 'mp_conv_msg_conv_id_idx');
                $table->foreign('conversation_id', 'mp_conv_msg_conv_fk')->references('id')->on('marketplace_conversations')->onDelete('cascade');
                $table->foreign('sender_id', 'mp_conv_msg_sender_fk')->references('id')->on('users')->onDelete('cascade');
            });
        }
    },
    'down' => function (Builder $schema) {
        $schema->dropIfExists('marketplace_conversation_messages');
        $schema->dropIfExists('marketplace_conversations');
    },
];
