<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Guarda de regressão para nomes de identificador (índices, uniques, FKs) das
 * migrations. O MySQL/MariaDB limitam identificadores a 64 chars e o PostgreSQL
 * a 63 (trunca silencioso). O Laravel gera o nome auto como
 * `{prefixo}{tabela}_{colunas}_{tipo}`, INCLUINDO o prefixo de tabela do host —
 * então uma instalação com `flarum_` estoura mesmo que sem prefixo caiba. Este
 * teste replica a nomenclatura do Laravel e reprova qualquer migration cujo
 * identificador auto-gerado passe do limite sob o prefixo mais longo comum.
 *
 * Sem DB: analisa os arquivos de migration estaticamente. Pega o bug antes de
 * qualquer engine, em qualquer runner. Índices/uniques/FKs com nome explícito
 * são ignorados (o Laravel não prefixa nomes explícitos). Ver CLAUDE.md §26/§39.
 */
final class MigrationIdentifierLengthTest extends TestCase
{
    /** Prefixo de tabela comum em produção; entra no nome do identificador. */
    private const PREFIX = 'flarum_';

    /** Limite portável: MySQL/MariaDB = 64, PostgreSQL = 63. Usamos o menor. */
    private const MAX_LEN = 63;

    private static function migrationsDir(): string
    {
        return dirname(__DIR__, 2) . '/migrations';
    }

    /** @return array<string, array{0: string}> */
    public static function migrationFiles(): array
    {
        $files = glob(self::migrationsDir() . '/*.php') ?: [];
        $out = [];
        foreach ($files as $f) {
            $out[basename($f)] = [$f];
        }
        return $out;
    }

    #[DataProvider('migrationFiles')]
    public function test_generated_identifier_names_fit_under_table_prefix(string $file): void
    {
        // nosemgrep: flarum-v2-server-side-fetch -- $file é um path local de migration vindo de glob(), nunca URL/input.
        $src = file_get_contents($file) ?: '';
        $offenders = [];
        foreach ($this->extractIdentifierNames($src) as $name) {
            if (strlen($name) > self::MAX_LEN) {
                $offenders[] = $name . ' (' . strlen($name) . ' chars)';
            }
        }

        self::assertSame(
            [],
            $offenders,
            "Identificador auto-gerado excede " . self::MAX_LEN . " chars sob o prefixo '" . self::PREFIX
                . "' em " . basename($file) . ". Dê um nome explícito e curto ao índice/FK.\n  - "
                . implode("\n  - ", $offenders)
        );
    }

    /**
     * Extrai os nomes de identificador que o Laravel geraria (sob PREFIX) para
     * cada índice/unique/FK SEM nome explícito no arquivo. Faz um scan stateful
     * por tabela corrente (create/table) e reconhece as formas usadas no repo.
     *
     * @return list<string>
     */
    private function extractIdentifierNames(string $src): array
    {
        $names = [];
        $table = null;

        foreach (preg_split('/\r?\n/', $src) ?: [] as $line) {
            if (preg_match("/->(?:create|createTableIfNotExists|table)\\(\\s*'([a-z0-9_]+)'/i", $line, $m)) {
                $table = $m[1];
            }
            if ($table === null) {
                continue;
            }

            // Índice/unique composto: ->index([...]) / ->unique([...]) sem 2º arg.
            if (preg_match("/->(index|unique)\\(\\s*\\[([^\\]]*)\\]\\s*\\)/", $line, $m)) {
                $names[] = $this->autoName($table, $this->cols($m[2]), $m[1]);
                continue;
            }
            // Índice/unique de coluna única por chamada dedicada: ->index('c') / ->unique('c') sem 2º arg.
            if (preg_match("/->(index|unique)\\(\\s*'([a-z0-9_]+)'\\s*\\)/i", $line, $m)) {
                $names[] = $this->autoName($table, [$m[2]], $m[1]);
                continue;
            }
            // Coluna com index/unique inline: ->tipo('col'...)...->unique()/->index() (parênteses vazios).
            if (preg_match("/->[a-zA-Z]+\\(\\s*'([a-z0-9_]+)'.*->(index|unique)\\(\\s*\\)/i", $line, $m)) {
                $names[] = $this->autoName($table, [$m[1]], $m[2]);
            }
            // FK sem nome explícito: ->foreign('col') (o 2º arg seria o nome).
            if (preg_match("/->foreign\\(\\s*'([a-z0-9_]+)'\\s*\\)/i", $line, $m)) {
                $names[] = $this->autoName($table, [$m[1]], 'foreign');
            } elseif (preg_match("/->foreign\\(\\s*\\[([^\\]]*)\\]\\s*\\)/", $line, $m)) {
                $names[] = $this->autoName($table, $this->cols($m[1]), 'foreign');
            }
        }

        return $names;
    }

    /**
     * Nomenclatura do Laravel (Blueprint::createIndexName): minúsculas de
     * `{prefixo}{tabela}_{colunas}_{tipo}`, com '-' e '.' virando '_'.
     *
     * @param list<string> $columns
     */
    private function autoName(string $table, array $columns, string $type): string
    {
        $raw = self::PREFIX . $table . '_' . implode('_', $columns) . '_' . $type;
        return str_replace(['-', '.'], '_', strtolower($raw));
    }

    /**
     * Colunas de um literal de array PHP ('a', 'b') → ['a','b'].
     *
     * @return list<string>
     */
    private function cols(string $arrayBody): array
    {
        preg_match_all("/'([a-z0-9_]+)'/i", $arrayBody, $m);
        return $m[1];
    }
}
