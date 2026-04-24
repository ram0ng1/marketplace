<?php

namespace Ramon\Marketplace\Service;

use Psr\Log\LoggerInterface;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

/**
 * Pós-processa ZIPs enviados pelo admin antes de servi-los ao cliente:
 *
 *  1. **Normaliza separadores** — ZIPs criados no Windows (ex: PowerShell
 *     Compress-Archive) usam `\` nos paths, o que quebra o `unzip` do Linux.
 *  2. **Ofusca PHP** — remove comentários, docblocks e whitespace de todos
 *     os .php via `php_strip_whitespace()`. Torna o código difícil de editar
 *     e esconde dicas sobre onde remover checagens de licença. Arquivos não
 *     PHP (composer.json, YAML, assets) ficam intactos.
 *  3. **Re-zip** com forward slashes via PHP's ZipArchive.
 */
class ZipPostProcessor
{
    public function __construct(protected LoggerInterface $logger) {}

    /**
     * @return array{normalized:bool, obfuscated_count:int, total_files:int}
     */
    public function process(string $zipPath, bool $obfuscate = true): array
    {
        if (! is_file($zipPath)) {
            throw new \RuntimeException("ZIP not found: {$zipPath}");
        }

        $tmpDir = sys_get_temp_dir() . '/mp_zip_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0775, true);

        // 1) Extract — ZipArchive aceita paths com \ e os converte para /
        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) {
            throw new \RuntimeException('Failed to open ZIP for processing');
        }
        $original = [];
        $hasBackslash = false;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            if (! $stat) continue;
            $raw = $stat['name'];
            $clean = str_replace('\\', '/', $raw);
            if ($raw !== $clean) $hasBackslash = true;
            $original[] = $clean;
        }
        $zip->extractTo($tmpDir);
        $zip->close();

        // Se tinha \, os arquivos extraídos têm nomes estranhos tipo "src\File.php"
        // em vez de "src/File.php". Precisamos normalizar no filesystem também.
        if ($hasBackslash) {
            $this->normalizeFilesystemPaths($tmpDir);
        }

        // 2) Ofusca .php files
        $obfuscated = 0;
        $total = 0;
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmpDir, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($it as $file) {
            /** @var \SplFileInfo $file */
            if (! $file->isFile()) continue;
            $total++;
            if (! $obfuscate) continue;
            if (strtolower($file->getExtension()) !== 'php') continue;

            $stripped = @php_strip_whitespace($file->getPathname());
            // Só escrevemos se a saída for PHP válido que começa com <?php.
            // NUNCA injetar "<?php ... ?>" no topo — o ?> fecharia o código
            // e tudo depois viraria texto literal (namespace, classes, etc).
            if ($stripped !== false && $stripped !== '' && str_starts_with(ltrim($stripped), '<?php')) {
                @file_put_contents($file->getPathname(), $stripped);
                $obfuscated++;
            }
        }

        // 3) Re-zip com paths normalizados
        @unlink($zipPath);
        $newZip = new ZipArchive();
        if ($newZip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            $this->rrmdir($tmpDir);
            throw new \RuntimeException('Failed to create normalized ZIP');
        }
        $this->addDirectoryToZip($newZip, $tmpDir, '');
        $newZip->close();

        $this->rrmdir($tmpDir);

        return [
            'normalized'       => $hasBackslash,
            'obfuscated_count' => $obfuscated,
            'total_files'      => $total,
        ];
    }

    /**
     * Quando ZipArchive extrai arquivos com `\` no nome, ele cria arquivos
     * literais chamados "src\File.php" em vez da estrutura de diretórios.
     * Essa função detecta e move para a estrutura correta.
     */
    protected function normalizeFilesystemPaths(string $dir): void
    {
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($it as $file) {
            /** @var \SplFileInfo $file */
            if (! $file->isFile()) continue;
            $name = $file->getFilename();
            if (! str_contains($name, '\\')) continue;

            $relative = str_replace('\\', '/', $name);
            $newPath = $dir . '/' . $relative;
            @mkdir(dirname($newPath), 0775, true);
            @rename($file->getPathname(), $newPath);
        }
    }

    protected function addDirectoryToZip(ZipArchive $zip, string $baseDir, string $relativePath): void
    {
        $fullPath = $baseDir . ($relativePath ? '/' . $relativePath : '');
        $entries = @scandir($fullPath) ?: [];

        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') continue;
            $entryRel = $relativePath ? $relativePath . '/' . $entry : $entry;
            $entryAbs = $fullPath . '/' . $entry;

            if (is_dir($entryAbs)) {
                $zip->addEmptyDir($entryRel);
                $this->addDirectoryToZip($zip, $baseDir, $entryRel);
            } elseif (is_file($entryAbs)) {
                $zip->addFile($entryAbs, $entryRel);
            }
        }
    }

    protected function rrmdir(string $dir): void
    {
        if (! is_dir($dir)) return;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $f) {
            /** @var \SplFileInfo $f */
            $p = $f->getPathname();
            if ($f->isDir()) @rmdir($p);
            else @unlink($p);
        }
        @rmdir($dir);
    }
}
