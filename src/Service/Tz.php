<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;

/**
 * Padronização de fuso horário do marketplace.
 *
 * Convenção: os registros permanecem em UTC no banco (default do Laravel),
 * mas todos os timestamps VISÍVEIS (respostas JSON, logs, comparações de
 * exibição) são convertidos para America/Sao_Paulo (UTC-3).
 */
class Tz
{
    public const ZONE = 'America/Sao_Paulo';

    public static function now(): Carbon
    {
        return Carbon::now(self::ZONE);
    }

    /**
     * Converte um Carbon (em qualquer zona) para ISO 8601 com offset -03:00.
     * Aceita null e retorna null — pronto pra serialização JSON.
     */
    public static function iso(?Carbon $dt): ?string
    {
        return $dt?->copy()?->setTimezone(self::ZONE)?->toIso8601String();
    }
}
