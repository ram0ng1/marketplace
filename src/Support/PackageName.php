<?php

namespace Ramon\Marketplace\Support;

/**
 * Validação do nome de pacote Composer (`vendor/nome`).
 *
 * Por que é uma classe e não um `trim()` no controller: o valor guardado aqui
 * volta ao usuário DENTRO DE UM COMANDO — a loja renderiza um botão que copia
 * `composer require <package_name>` para a área de transferência. Um nome com
 * `;`, `&&` ou quebra de linha vira um segundo comando quando a vítima cola no
 * terminal (ClickFix). O front recusa copiar o que não casar com esta mesma
 * forma; aqui a gente impede que o valor sequer seja gravado.
 *
 * A regex é a oficial do schema do composer.json.
 */
class PackageName
{
    public const PATTERN = '/^[a-z0-9]([_.-]?[a-z0-9]+)*\/[a-z0-9](([_.]|-{1,2})?[a-z0-9]+)*$/';

    public const MAX_LENGTH = 120;

    public static function isValid(mixed $value): bool
    {
        return is_string($value)
            && $value !== ''
            && mb_strlen($value) <= self::MAX_LENGTH
            && preg_match(self::PATTERN, $value) === 1;
    }

    /**
     * Normaliza o que veio do request: `null` quando vazio, e `null` também
     * quando o formato não é um nome de pacote (o chamador decide se rejeita
     * com 422 ou apenas não grava).
     */
    public static function normalize(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $clean = strtolower(trim($value));

        return self::isValid($clean) ? $clean : null;
    }
}
