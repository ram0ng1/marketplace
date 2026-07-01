<?php

namespace Ramon\Marketplace\Service\Zip;

use FilesystemIterator;
use Flarum\Foundation\Paths;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

/**
 * Descompacta + valida ZIPs entrando no pipeline de pós-processamento.
 *
 * Camadas de defesa:
 *   - validateEntries(): bloqueia zip-bomb, zip-slip, stream wrappers,
 *     null bytes, caminhos absolutos ANTES da extração;
 *   - extract(): extrai pro tmpDir e confirma que nenhum arquivo escapou;
 *   - normalizePaths(): renomeia entries com `\\` Windows-style;
 *   - stripUnwanted(): remove dev-only files (.git, node_modules, etc.).
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class ZipExtractor
{
    use ZipFsHelper;

    /** Teto total (bytes descompactados) do arquivo — compartilhado entre a validação pré-extração e a verificação pós-extração. */
    protected const TOTAL_LIMIT = 300 * 1024 * 1024;

    public function __construct(
        protected Paths $paths,
    ) {}

    /**
     * Abre o ZIP, valida entries (zip-slip / zip-bomb / stream wrappers),
     * extrai pra `$tmpDir` e confirma que nada escapou da sandbox.
     *
     * @return bool true quando há entries com `\\` (precisa de normalização posterior).
     * @throws \RuntimeException em qualquer violação de política ou escape.
     */
    public function extract(string $zipPath, string $tmpDir): bool
    {
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            throw new \RuntimeException('Failed to open ZIP for processing');
        }

        $hasBackslash = $this->validateEntries($zip);
        $zip->extractTo($tmpDir);
        $zip->close();

        $tmpReal = realpath($tmpDir) ?: $tmpDir;
        $iter = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpReal, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST
        );

        // Defesa em profundidade contra zip-bomb: validateEntries() confia nos
        // tamanhos DECLARADOS no diretório do ZIP, que um arquivo hostil pode
        // sub-declarar. Aqui somamos os bytes REAIS já inflados em disco e, se
        // estourarem o teto total, apagamos a árvore e abortamos.
        $actualBytes = 0;
        foreach ($iter as $f) {
            $real = realpath($f->getPathname());
            if ($real === false || ! str_starts_with($real . DIRECTORY_SEPARATOR, $tmpReal . DIRECTORY_SEPARATOR)) {
                $this->rrmdir($tmpDir);
                throw new \RuntimeException('Refused: extracted file escaped tmpDir');
            }
            if ($f->isFile()) {
                $actualBytes += (int) $f->getSize();
                if ($actualBytes > self::TOTAL_LIMIT) {
                    $this->rrmdir($tmpDir);
                    throw new \RuntimeException('Refused: archive total size exceeds limit');
                }
            }
        }

        return $hasBackslash;
    }

    /**
     * Valida cada entry antes de extrair: bloqueia zip-bomb, zip-slip,
     * stream wrappers (`phar://`, `php://filter`), null bytes e caminhos
     * absolutos.
     *
     * @return bool true quando há entries com `\\` e normalização de path é
     *              necessária a seguir.
     * @throws \RuntimeException em qualquer violação de política.
     */
    public function validateEntries(ZipArchive $zip): bool
    {
        $entryLimit   = 50  * 1024 * 1024;
        $totalLimit   = self::TOTAL_LIMIT;
        $totalBytes   = 0;
        $hasBackslash = false;

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            if (! $stat) continue;
            $name = $stat['name'];
            if (strpos($name, '\\') !== false) {
                $hasBackslash = true;
                $name = str_replace('\\', '/', $name);
            }
            if (str_contains($name, "\0") || str_contains($name, '://')) {
                $zip->close();
                throw new \RuntimeException('Refused: stream-wrapper or null in entry name');
            }
            if (str_starts_with($name, '/') || str_contains($name, '../') || $name === '..') {
                $zip->close();
                throw new \RuntimeException('Refused: zip-slip in entry name: ' . $name);
            }
            $size = (int) ($stat['size'] ?? 0);
            if ($size > $entryLimit) {
                $zip->close();
                throw new \RuntimeException('Refused: entry exceeds size limit: ' . $name);
            }
            $totalBytes += $size;
            if ($totalBytes > $totalLimit) {
                $zip->close();
                throw new \RuntimeException('Refused: archive total size exceeds limit');
            }
        }
        return $hasBackslash;
    }

    /**
     * Renomeia entries com `\\` Windows-style para usar `/`. Chamado apenas
     * quando `extract()` retorna true.
     */
    public function normalizePaths(string $dir): void
    {
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $file) {
            if (! $file->isFile()) continue;
            $name = $file->getFilename();
            if (strpos($name, '\\') === false) continue;
            $relative = str_replace('\\', '/', $name);
            $newPath = $dir . '/' . $relative;
            $parent = dirname($newPath);
            if (! is_dir($parent) && ! @mkdir($parent, 0775, true) && ! is_dir($parent)) {
                throw new \RuntimeException('Failed to create directory for normalized entry: ' . $relative);
            }
            // Engolir esta falha deixaria um arquivo com `\\` no nome na
            // árvore — repackear esse artefato malformado quebraria a
            // extensão na máquina do comprador. Aborta o pipeline.
            if (! @rename($file->getPathname(), $newPath)) {
                throw new \RuntimeException('Failed to normalize entry path: ' . $name);
            }
        }
    }

    /**
     * Remove arquivos/dirs dev-only do ZIP final entregue ao cliente
     * (node_modules, .git, tests, source maps, LICENSE files genéricos, etc).
     */
    public function stripUnwanted(string $dir): void
    {
        $dirsToStrip = [
            'js/src',
            'js/node_modules',
            'node_modules',
            'tests',
            'test',
            'scripts',
            '.git',
            '.github',
            '.idea',
            '.vscode',
            '.husky',
            '.claude',
            'docs',
        ];
        foreach ($dirsToStrip as $rel) {
            $abs = $dir . '/' . $rel;
            if (is_dir($abs)) {
                $this->rrmdir($abs);
            }
        }

        $filesToStrip = [
            'js/package.json',
            'js/package-lock.json',
            'js/yarn.lock',
            'js/pnpm-lock.yaml',
            'js/tsconfig.json',
            'js/webpack.config.js',
            'js/webpack.config.mjs',
            'js/.gitignore',
            'js/Gulpfile.js',
            'js/eslint.config.js',
            'js/eslint.config.mjs',
            'phpunit.xml',
            'phpunit.xml.dist',
            'phpstan.neon',
            'phpstan.neon.dist',
            'phpstan-baseline.neon',
            'phpstan-baseline-courses.neon',
            '.editorconfig',
            '.gitignore',
            '.gitattributes',
            '.semgrepignore',
            '.claudeignore',
            '.styleci.yml',
            '.eslintrc',
            '.eslintrc.json',
            '.prettierrc',
            '.prettierignore',
            'eslint.config.js',
            'eslint.config.mjs',
        ];
        foreach ($filesToStrip as $rel) {
            $abs = $dir . '/' . $rel;
            if (is_file($abs)) {
                @unlink($abs);
            }
        }

        $licenseNames = ['LICENSE', 'LICENCE', 'COPYING', 'MIT-LICENSE', 'LICENSE.md', 'LICENSE.txt'];

        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $file) {
            if (! $file->isFile()) continue;

            if (strtolower($file->getExtension()) === 'map') {
                @unlink($file->getPathname());
                continue;
            }

            $name = $file->getFilename();
            foreach ($licenseNames as $candidate) {
                if (strcasecmp($name, $candidate) === 0) {
                    @unlink($file->getPathname());
                    break;
                }
            }
        }
    }
}
