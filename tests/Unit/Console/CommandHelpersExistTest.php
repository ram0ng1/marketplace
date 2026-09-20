<?php

namespace Tests\Unit\Console;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Regressão: `Flarum\Console\AbstractCommand` só oferece `info()` e `error()`.
 * Helpers no estilo Laravel (`line`, `warn`, `comment`, `table`...) NÃO existem
 * — chamar um deles é "Call to undefined method", e como quase sempre mora num
 * ramo raro (`--dry-run`), passa batido até alguém rodar em produção. Foi o
 * caso de cleanup-zips, purge-telemetry e purge-stripe-events em Set/2026.
 */
final class CommandHelpersExistTest extends TestCase
{
    /** @return iterable<string, array{0: string}> */
    public static function commandFiles(): iterable
    {
        foreach (glob(__DIR__ . '/../../../src/Console/*.php') ?: [] as $file) {
            yield basename($file) => [$file];
        }
    }

    #[DataProvider('commandFiles')]
    public function test_every_this_call_targets_a_real_method(string $file): void
    {
        $class = 'Ramon\\Marketplace\\Console\\' . basename($file, '.php');
        $this->assertTrue(class_exists($class), "$class não carregou");

        // nosemgrep: flarum-v2-server-side-fetch -- $file é um path local de src/Console vindo de glob(), nunca URL/input.
        $source = (string) file_get_contents($file);
        preg_match_all('/\$this->([A-Za-z_][A-Za-z0-9_]*)\s*\(/', $source, $m);

        $missing = array_values(array_filter(
            array_unique($m[1]),
            fn (string $method) => ! method_exists($class, $method)
        ));

        $this->assertSame([], $missing, basename($file) . ' chama método(s) inexistente(s) em $this');
    }
}
