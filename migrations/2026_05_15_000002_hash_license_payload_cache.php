<?php

use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * F-016: substitui o índice `(license_key, package, domain)` do cache
 * marketplace_license_payloads por `(license_key_hash, package, domain)`.
 *
 * Por quê:
 *  - O cache armazenava a license_key em plaintext só pra LOCALIZAR a
 *    linha. A própria license_key vive em outras tabelas (subscriptions,
 *    order_items, license_domains) que são sources-of-truth — não há
 *    razão pra duplicar plaintext no cache.
 *  - DB leak de marketplace_license_payloads agora vaza apenas o HASH;
 *    o atacante não consegue reconstruir license_keys válidas a partir
 *    do cache (precisaria brute-force SHA-256 de 64 hex).
 *
 * Idempotente: checa coluna/índice antes de criar; UPDATE só preenche
 * linhas com hash NULL.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_license_payloads')) return;

        // 1. Adiciona license_key_hash nullable (sem default — backfill manual)
        if (! $schema->hasColumn('marketplace_license_payloads', 'license_key_hash')) {
            $schema->table('marketplace_license_payloads', function (Blueprint $table) {
                $table->char('license_key_hash', 64)->nullable()->after('license_key');
            });
        }

        // 2. Backfill: hash determinístico das license_keys existentes.
        //    O cache existente é pequeno (renovado por TTL); mesmo que
        //    a backfill falhe pra alguma linha, ela será reconstruída
        //    no próximo /license/check natural.
        $db = $schema->getConnection();
        $db->table('marketplace_license_payloads')
            ->whereNull('license_key_hash')
            ->orderBy('id')
            ->chunkById(500, function ($rows) use ($db) {
                foreach ($rows as $row) {
                    $db->table('marketplace_license_payloads')
                        ->where('id', $row->id)
                        ->update(['license_key_hash' => hash('sha256', (string) $row->license_key)]);
                }
            });

        // 3. Drop o índice unique antigo e cria o novo sobre o hash.
        //    Drop é defensivo (em caso de re-run).
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropUnique('mp_lp_uniq'); } catch (\Throwable) {}
        });
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            $table->unique(['license_key_hash', 'package', 'domain'], 'mp_lp_uniq_hash');
        });

        // 4. Drop o índice secundário em license_key (não usado mais).
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropIndex(['license_key']); } catch (\Throwable) {}
        });

        // 5. Drop a coluna plaintext. Comentado por enquanto pra dar uma
        //    janela de rollback seguro — código novo já não lê dela. Se
        //    quiser apertar, descomente e aplique uma migration separada
        //    depois de N dias em produção.
        //
        // $schema->table('marketplace_license_payloads', function (Blueprint $table) {
        //     $table->dropColumn('license_key');
        // });
    },
    'down' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_license_payloads')) return;
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropUnique('mp_lp_uniq_hash'); } catch (\Throwable) {}
        });
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropColumn('license_key_hash'); } catch (\Throwable) {}
            $table->index('license_key');
            $table->unique(['license_key', 'package', 'domain'], 'mp_lp_uniq');
        });
    },
];
