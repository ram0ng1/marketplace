<?php

use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Schema\Builder;

/**
 * F-018: normaliza códigos de cupom existentes para uppercase.
 *
 * O model passa a fazer isso automaticamente no `saving`, mas registros
 * antigos com letras minúsculas (criados antes deste patch) precisam ser
 * convertidos pra que o lookup `where('code', strtoupper($input))` casse
 * corretamente. A query é atômica: um único UPDATE com UPPER(code).
 *
 * Idempotente: rodar de novo é no-op (UPPER(UPPER(x)) == UPPER(x)).
 *
 * Sem rollback — nada a desfazer; a normalização não destrói informação.
 */
return [
    'up' => function (Builder $schema) {
        $db = $schema->getConnection();
        if (! $schema->hasTable('marketplace_coupons')) return;

        // Honra db.prefix — Flarum pode estar configurado com prefixo
        // (`flarum_`, etc); raw SQL não aplica automaticamente.
        $table = $db->getTablePrefix() . 'marketplace_coupons';

        // UPPER(TRIM(...)) é portável entre MySQL/MariaDB/PostgreSQL/SQLite —
        // todos suportam essas funções escalares. Sem branch por driver.
        $db->statement("UPDATE {$table} SET code = UPPER(TRIM(code)) WHERE code <> UPPER(TRIM(code))");
    },
    'down' => function () {
        // Não há rollback útil — não temos como restaurar o casing original.
    },
];
