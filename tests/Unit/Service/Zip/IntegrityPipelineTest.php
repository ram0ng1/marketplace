<?php

namespace Tests\Unit\Service\Zip;

use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Ramon\Marketplace\Service\IntegrityInjector;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\Zip\LicenseStubInjector;
use Ramon\Marketplace\Service\Zip\ZipExtractor;
use Ramon\Marketplace\Service\Zip\ZipRepacker;
use Ramon\Marketplace\Service\Zip\ZipWatermarker;
use Ramon\Marketplace\Service\ZipPostProcessor;
use ZipArchive;

/**
 * Regressão: o mapa de integridade embutido no ZIP tem que bater com os
 * bytes ENTREGUES ao comprador.
 *
 * Em Set/2026 o mapa era calculado antes do `php_strip_whitespace` (e a marca
 * d'água por download ainda reescrevia arquivos depois): 503 de 519 hashes
 * saíam velhos. Como `extend.php` carrega `Support\BootSettings` antes do
 * `gate()`, o loader de integridade marcava violação e `isValid()` devolvia
 * false sem nunca consultar `/license/check` — extensão ativa, admin vazio,
 * licença com "last check: never".
 */
final class IntegrityPipelineTest extends TestCase
{
    private string $base;

    protected function setUp(): void
    {
        $base = sys_get_temp_dir() . '/mp_integrity_test_' . bin2hex(random_bytes(6));
        mkdir($base . '/storage', 0777, true);
        $this->base = (string) realpath($base);
    }

    protected function tearDown(): void
    {
        $this->rrmdir($this->base);
    }

    public function test_processed_zip_ships_a_map_matching_the_delivered_bytes(): void
    {
        $zip = $this->buildSourceZip();

        $this->processor()->process($zip, true, null, false);

        $root = $this->extract($zip, 'processed');
        $this->assertSame([], (new IntegrityInjector(new NullLogger()))->stale($root));
        $this->assertNotEmpty($this->filesWithLoader($root), 'nenhum arquivo recebeu o loader de integridade');
    }

    public function test_loading_delivered_files_does_not_flag_a_violation(): void
    {
        $zip = $this->buildSourceZip();
        $this->processor()->process($zip, true, null, false);
        $root = $this->extract($zip, 'loaded');

        unset($GLOBALS['__mp_integrity_violated']);
        foreach ($this->filesWithLoader($root) as $file) {
            require $file;
        }

        $this->assertArrayNotHasKey('__mp_integrity_violated', $GLOBALS);
    }

    public function test_watermark_keeps_the_map_in_sync(): void
    {
        $zip = $this->buildSourceZip();
        $processor = $this->processor();
        $processor->process($zip, true, null, false);

        $processor->applyWatermark($zip, 'mp_lic_' . str_repeat('ab', 20), 7, 1_700_000_000);

        $root = $this->extract($zip, 'watermarked');
        $this->assertNotEmpty($this->grep($root, '@ext-fp:'), 'a marca d\'água não foi aplicada');
        $this->assertSame([], (new IntegrityInjector(new NullLogger()))->stale($root));
    }

    public function test_stale_detects_and_rehash_repairs_a_mutated_tree(): void
    {
        $zip = $this->buildSourceZip();
        $this->processor()->process($zip, true, null, false);
        $root = $this->extract($zip, 'mutated');
        $integrity = new IntegrityInjector(new NullLogger());

        file_put_contents($root . '/src/Alpha.php', "\n/* mexido depois do hash */\n", FILE_APPEND);

        $this->assertSame(['src/Alpha.php'], $integrity->stale($root));
        $this->assertNotNull($integrity->rehash($root)['file']);
        $this->assertSame([], $integrity->stale($root));
    }

    private function processor(): ZipPostProcessor
    {
        $logger    = new NullLogger();
        $paths     = new Paths(['base' => $this->base, 'public' => $this->base, 'storage' => $this->base . '/storage']);
        $extractor = new ZipExtractor($paths);
        $repacker  = new ZipRepacker($paths);
        $integrity = new IntegrityInjector($logger);

        return new ZipPostProcessor(
            $logger,
            new Config(['url' => 'https://marketplace.test']),
            $integrity,
            $paths,
            $extractor,
            $repacker,
            new LicenseStubInjector($logger, $this->createMock(LicenseSigner::class), $paths),
            new ZipWatermarker($logger, $paths, $extractor, $repacker, $integrity),
        );
    }

    /**
     * ZIP no layout de release do GitHub (`<pasta>/...`), com comentários e
     * whitespace de sobra para o `php_strip_whitespace` realmente mudar bytes.
     */
    private function buildSourceZip(): string
    {
        $suffix = bin2hex(random_bytes(4));
        $zipPath = $this->base . '/source_' . $suffix . '.zip';

        $zip = new ZipArchive();
        $this->assertTrue($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        $zip->addFromString('vendor-ext/composer.json', '{"name":"vendor/ext","type":"flarum-extension"}');
        $zip->addFromString('vendor-ext/extend.php', "<?php\n\n// manifesto\nreturn [\n    // vazio\n];\n");
        foreach (['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'] as $name) {
            $zip->addFromString(
                "vendor-ext/src/$name.php",
                "<?php\n\nnamespace Fixture\\Ext$suffix;\n\n/**\n * Docblock que o strip remove.\n */\nclass $name\n{\n    // comentário\n    public function id(): string\n    {\n        return '$name';\n    }\n}\n"
            );
        }
        $zip->close();

        return $zipPath;
    }

    private function extract(string $zipPath, string $label): string
    {
        $dir = $this->base . '/' . $label;
        mkdir($dir, 0777, true);
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($zipPath));
        $zip->extractTo($dir);
        $zip->close();

        return $dir . '/vendor-ext';
    }

    /** @return list<string> */
    private function filesWithLoader(string $root): array
    {
        return array_values(array_filter(
            $this->grep($root, '__mp_integrity_violated'),
            fn (string $f) => ! str_contains(str_replace('\\', '/', $f), '/.marketplace/')
        ));
    }

    /** @return list<string> */
    private function grep(string $root, string $needle): array
    {
        $out = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $f) {
            if (! $f->isFile() || $f->getExtension() !== 'php') continue;
            $path = $f->getPathname();
            // nosemgrep: flarum-v2-server-side-fetch -- $path vem do iterador sobre o diretório temporário do próprio teste, nunca URL/input.
            if (str_contains((string) file_get_contents($path), $needle)) {
                $out[] = $path;
            }
        }
        sort($out);
        return $out;
    }

    private function rrmdir(string $dir): void
    {
        if (! is_dir($dir)) return;
        $it = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $f) {
            $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
        }
        @rmdir($dir);
    }
}
