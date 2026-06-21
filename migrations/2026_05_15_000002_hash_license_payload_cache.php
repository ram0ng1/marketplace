<?php

use Illuminate\Database\ConnectionInterface;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Data migration (rehash de license_key para SHA256 no cache de payloads). Forma raw Builder usada por §26 —
 * `Flarum\Database\Migration` cobre DDL, não DML; backfills / re-hashes /
 * normalização de linhas existentes precisam da closure crua.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_license_payloads')) return;

        if (! $schema->hasColumn('marketplace_license_payloads', 'license_key_hash')) {
            $schema->table('marketplace_license_payloads', function (Blueprint $table) {
                $table->char('license_key_hash', 64)->nullable()->after('license_key');
            });
        }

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

        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropUnique('mp_lp_uniq'); } catch (\Throwable) {}
        });
        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            $table->unique(['license_key_hash', 'package', 'domain'], 'mp_lp_uniq_hash');
        });

        $schema->table('marketplace_license_payloads', function (Blueprint $table) {
            try { $table->dropIndex(['license_key']); } catch (\Throwable) {}
        });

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
