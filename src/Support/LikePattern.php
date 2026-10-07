<?php

namespace Ramon\Marketplace\Support;

/**
 * Padrão `LIKE '%termo%'` com os curingas do usuário escapados: `%` e `_`
 * digitados na busca casam literalmente, em vez de ampliar a consulta.
 */
final class LikePattern
{
    public static function contains(string $needle): string
    {
        return '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $needle).'%';
    }

    /**
     * Lê um parâmetro de busca da query string: só aceita string (um
     * `?search[]=` vira vazio) e apara espaços.
     *
     * @param array<string, mixed> $query
     */
    public static function param(array $query, string $key = 'search'): string
    {
        $value = $query[$key] ?? '';

        return is_string($value) ? trim($value) : '';
    }
}
