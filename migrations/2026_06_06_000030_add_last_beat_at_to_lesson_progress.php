<?php

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Database\Schema\Builder;

/**
 * Carimbo de relógio (unix) da última batida de heartbeat por aula/usuário.
 * Base do anti-flood em {@see \Ramon\Marketplace\Service\CourseAccess}: o
 * crédito de tempo assistido é limitado ao tempo real decorrido entre batidas.
 */
return [
    'up' => function (Builder $schema) {
        if (! $schema->hasTable('marketplace_lesson_progress')) return;
        if ($schema->hasColumn('marketplace_lesson_progress', 'last_beat_at')) return;

        $schema->table('marketplace_lesson_progress', function (Blueprint $table) {
            $table->unsignedInteger('last_beat_at')->nullable();
        });
    },
    'down' => function (Builder $schema) {
        if ($schema->hasTable('marketplace_lesson_progress')
            && $schema->hasColumn('marketplace_lesson_progress', 'last_beat_at')) {
            $schema->table('marketplace_lesson_progress', function (Blueprint $table) {
                $table->dropColumn('last_beat_at');
            });
        }
    },
];
