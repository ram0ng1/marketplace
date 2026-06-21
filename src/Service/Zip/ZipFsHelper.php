<?php

namespace Ramon\Marketplace\Service\Zip;

use FilesystemIterator;
use Flarum\Foundation\Paths;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Trait compartilhada pelos colaboradores Zip\* — concentra as primitivas
 * de filesystem locais ao pipeline de pós-processamento. Cada colaborador
 * (Extractor, LicenseStubInjector, Watermarker, Repacker) precisa de
 * `rrmdir`, `resolveTmpBase` e `detectExtensionRoot`; mantendo no trait
 * evitamos copy-paste sem introduzir um quinto serviço só pra utilitários.
 *
 * Consumidores precisam de uma propriedade `protected Paths $paths`
 * injetada via construtor.
 */
trait ZipFsHelper
{
    /**
     * Diretório temporário sob `paths->storage/marketplace/.tmp`. §54-allowed:
     * pipelines de ZIP precisam de paths nativos pra `ZipArchive` /
     * `php_strip_whitespace` operar; `sys_get_temp_dir` é o último fallback
     * (host com storage não-gravável) e nunca o caminho preferido.
     */
    protected function resolveTmpBase(): string
    {
        $base = $this->paths->storage . '/marketplace/.tmp';
        if (! is_dir($base)) @mkdir($base, 0700, true);
        if (is_dir($base) && is_writable($base)) return $base;
        return sys_get_temp_dir();
    }

    /**
     * Localiza a raiz da extensão dentro da árvore extraída — subdir que
     * contém `extend.php` ou `composer.json`. Cai em `$rootDir` quando
     * nenhum dos dois é encontrado (ZIP exótico, sem layout Flarum padrão).
     */
    protected function detectExtensionRoot(string $rootDir): string
    {
        if (is_file($rootDir . '/extend.php') || is_file($rootDir . '/composer.json')) {
            return $rootDir;
        }
        $entries = @scandir($rootDir) ?: [];
        foreach ($entries as $e) {
            if ($e === '.' || $e === '..') continue;
            $sub = $rootDir . '/' . $e;
            if (is_dir($sub) && (is_file($sub . '/extend.php') || is_file($sub . '/composer.json'))) {
                return $sub;
            }
        }
        return $rootDir;
    }

    /**
     * Recursive rmdir — limpa o tmpDir em qualquer caminho de saída.
     *
     * As remoções usam `@` de forma deliberada: rrmdir roda em paths de
     * cleanup (inclusive em `finally`/após exceção), onde uma falha de
     * `unlink`/`rmdir` apenas vaza um diretório temporário — nunca afeta o
     * artefato entregue ao comprador. Lançar aqui mascararia a exceção
     * original que disparou o cleanup; por isso a falha é silenciosa por
     * design (ao contrário das escritas em ZipExtractor/ZipPostProcessor,
     * onde a integridade do ZIP está em jogo e a falha aborta o pipeline).
     */
    protected function rrmdir(string $dir): void
    {
        if (! is_dir($dir)) return;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $f) {
            $p = $f->getPathname();
            if ($f->isDir()) {
                @rmdir($p);
            } else {
                @unlink($p);
            }
        }
        @rmdir($dir);
    }
}
