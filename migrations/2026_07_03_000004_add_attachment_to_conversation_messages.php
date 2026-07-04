<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Anexo de imagem nas mensagens do chat de suporte. Guarda só o nome do arquivo
 * (armazenado no disco privado marketplace-private, servido por controller
 * autorizado ao participante). Idempotente.
 */
return [
    'up' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_conversation_messages') && ! $schema->hasColumn('marketplace_conversation_messages', 'attachment_path')) {
            $schema->table('marketplace_conversation_messages', function (Blueprint $t) {
                $t->string('attachment_path')->nullable()->after('body');
            });
        }
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_conversation_messages') && $schema->hasColumn('marketplace_conversation_messages', 'attachment_path')) {
            $schema->table('marketplace_conversation_messages', function (Blueprint $t) {
                $t->dropColumn('attachment_path');
            });
        }
    },
];
