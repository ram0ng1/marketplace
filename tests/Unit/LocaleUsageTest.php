<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Yaml\Yaml;

/**
 * Cobertura de uso do locale: toda chave `ramon-marketplace.*` referenciada no
 * JS/TS precisa existir em en.yml E em pt-BR.yml.
 *
 * Complementa o LocaleParityTest (que só compara en ↔ pt entre si) e a regra
 * ESLint no-hardcoded-text (que pega texto cru em JSX). Sem este teste, uma
 * chave usada no código mas ausente nos DOIS locales passa batido — a paridade
 * fica "ok" e o usuário vê a chave crua renderizada (ex.: o caso
 * `admin.products.empty_title`/`empty_hint`).
 *
 * Só chaves LITERAIS completas são checadas. Bases dinâmicas
 * (`trans('ramon-marketplace.admin.nav.' + key)`) terminam em `.` ou `_` e são
 * ignoradas — não dá para resolvê-las estaticamente.
 */
final class LocaleUsageTest extends TestCase
{
    private const PREFIX = 'ramon-marketplace.';

    /** @return list<string> chaves dot completas presentes no arquivo de locale */
    private function localeKeys(string $locale): array
    {
        $path = dirname(__DIR__, 2) . "/locale/$locale.yml";
        return array_keys($this->flatten((array) Yaml::parseFile($path)));
    }

    /**
     * @param  array<string, mixed> $data
     * @return array<string, true>
     */
    private function flatten(array $data, string $prefix = ''): array
    {
        $keys = [];
        foreach ($data as $key => $value) {
            $dotted = $prefix === '' ? (string) $key : "$prefix.$key";
            if (is_array($value)) {
                $keys += $this->flatten($value, $dotted);
            } else {
                $keys[$dotted] = true;
            }
        }

        return $keys;
    }

    /**
     * @return array<string, list<string>> chave => arquivos JS que a referenciam
     */
    private function referencedKeys(): array
    {
        $base = dirname(__DIR__, 2) . '/js/src';
        $refs = [];

        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($base, \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if (! preg_match('/\.(ts|tsx)$/', (string) $file)) {
                continue;
            }
            $src = (string) file_get_contents((string) $file);
            if (! preg_match_all('/[\'"](' . preg_quote(self::PREFIX, '/') . '[A-Za-z0-9_.]+)[\'"]/', $src, $m)) {
                continue;
            }
            foreach ($m[1] as $key) {
                // Pula bases dinâmicas (concatenadas com variável).
                $last = substr($key, -1);
                if ($last === '.' || $last === '_') {
                    continue;
                }
                $refs[$key][] = basename((string) $file);
            }
        }

        ksort($refs);

        return $refs;
    }

    public function test_every_referenced_key_exists_in_both_locales(): void
    {
        $en = array_flip($this->localeKeys('en'));
        $pt = array_flip($this->localeKeys('pt-BR'));

        $missing = [];
        foreach ($this->referencedKeys() as $key => $files) {
            $absent = [];
            if (! isset($en[$key])) {
                $absent[] = 'en';
            }
            if (! isset($pt[$key])) {
                $absent[] = 'pt-BR';
            }
            if ($absent !== []) {
                $missing[] = "$key  →  falta em [" . implode(', ', $absent) . "]  (usada em " . implode(', ', array_unique($files)) . ')';
            }
        }

        self::assertSame(
            [],
            $missing,
            "Chaves de tradução usadas no JS mas ausentes no locale:\n  - " . implode("\n  - ", $missing)
        );
    }
}
