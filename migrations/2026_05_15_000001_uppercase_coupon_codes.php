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

        // Não usamos `update()` do Eloquent aqui porque o saving observer
        // do model também trim()'ria — queremos um sweep direto SQL.
        // Drivers diferentes precisam de sintaxe diferente pro UPDATE com
        // expressão na coluna:
        $driver = $db->getDriverName();
        if ($driver === 'mysql' || $driver === 'mariadb') {
            $db->statement('UPDATE marketplace_coupons SET code = UPPER(TRIM(code)) WHERE code <> UPPER(TRIM(code))');
        } elseif ($driver === 'sqlite') {
            $db->statement('UPDATE marketplace_coupons SET code = UPPER(TRIM(code)) WHERE code <> UPPER(TRIM(code))');
        } elseif ($driver === 'pgsql') {
            $db->statement('UPDATE marketplace_coupons SET code = UPPER(TRIM(code)) WHERE code <> UPPER(TRIM(code))');
        }
    },
    'down' => function () {
        // Não há rollback útil — não temos como restaurar o casing original.
    },
];
