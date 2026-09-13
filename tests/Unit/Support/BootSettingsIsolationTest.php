<?php

namespace Tests\Unit\Support;

use PHPUnit\Framework\TestCase;
use Ramon\Marketplace\Support\BootSettings;

/**
 * Guarda de arquitetura: o acesso à classe concreta do container
 * (`Illuminate\Container\Container::getInstance()`) fica isolado em
 * BootSettings::fromGlobalContainer(). Nenhum outro arquivo de src/ nem o
 * extend.php pode chamá-lo; o extend.php consome o snapshot pela fábrica.
 */
final class BootSettingsIsolationTest extends TestCase
{
    private const ROOT = __DIR__ . '/../../..';

    public function test_only_boot_settings_touches_the_concrete_container(): void
    {
        $offenders = [];
        $files = array_merge($this->phpFiles(self::ROOT . '/src'), [self::ROOT . '/extend.php']);

        foreach ($files as $file) {
            $src = $this->codeWithoutComments((string) file_get_contents($file));
            if (! preg_match('/Container::getInstance\s*\(/', $src)) {
                continue;
            }
            $relative = str_replace('\\', '/', substr($file, strlen(self::ROOT) + 1));
            if ($relative !== 'src/Support/BootSettings.php') {
                $offenders[] = $relative;
            }
        }

        $this->assertSame([], $offenders, 'Container::getInstance() só é permitido em src/Support/BootSettings.php');
        $this->assertStringContainsString(
            'Container::getInstance()',
            (string) file_get_contents(self::ROOT . '/src/Support/BootSettings.php'),
            'a fábrica precisa continuar sendo o único ponto de acesso concreto'
        );
    }

    public function test_extend_php_uses_the_factory(): void
    {
        $extend = (string) file_get_contents(self::ROOT . '/extend.php');

        $this->assertStringContainsString('Support\BootSettings::fromGlobalContainer()', $extend);
        $this->assertStringNotContainsString('use Flarum\Settings\SettingsRepositoryInterface;', $extend,
            'extend.php não resolve mais settings/config à mão');
        $this->assertTrue(method_exists(BootSettings::class, 'fromGlobalContainer'));
    }

    public function test_factory_falls_back_to_defaults_without_bindings(): void
    {
        $boot = BootSettings::fromGlobalContainer();

        $this->assertSame('/shop', $boot->shopPath());
        $this->assertTrue($boot->refundsEnabled());
        $this->assertTrue($boot->composerEnabled());
        $this->assertTrue($boot->plansEnabled());
        $this->assertFalse($boot->debugMode());
    }

    /**
     * Docblocks podem citar getInstance() ao explicar o tradeoff; só código
     * executável conta.
     */
    private function codeWithoutComments(string $src): string
    {
        $out = '';
        foreach (token_get_all($src) as $token) {
            if (is_array($token)) {
                if ($token[0] === T_COMMENT || $token[0] === T_DOC_COMMENT) {
                    continue;
                }
                $out .= $token[1];
            } else {
                $out .= $token;
            }
        }

        return $out;
    }

    /**
     * @return list<string>
     */
    private function phpFiles(string $dir): array
    {
        $out = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if ($file->getExtension() === 'php') {
                $out[] = $file->getPathname();
            }
        }

        return $out;
    }
}
