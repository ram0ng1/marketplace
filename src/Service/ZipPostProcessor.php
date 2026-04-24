<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Flarum\Foundation\Config;
use Psr\Log\LoggerInterface;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

/**
 * Pós-processa ZIPs enviados pelo admin antes de servi-los ao cliente:
 *
 *  1. Normaliza separadores de path (Windows \\ -> Unix /)
 *  2. Substitui o placeholder {{MARKETPLACE_URL}} nos .php pela URL
 *     do servidor atual — garante que a extensão sempre valide licença
 *     contra o marketplace do vendedor, não contra o Flarum do cliente.
 *  3. Ofusca PHP via php_strip_whitespace()
 *  4. Re-zip com paths padronizados
 */
class ZipPostProcessor
{
    public const MARKETPLACE_URL_PLACEHOLDER = '{{MARKETPLACE_URL}}';

    public function __construct(
        protected LoggerInterface $logger,
        protected Config $config,
    ) {}

    /**
     * @return array{normalized: bool, obfuscated_count: int, total_files: int}
     */
    public function process(string $zipPath, bool $obfuscate = true): array
    {
        if (! is_file($zipPath)) {
            throw new \RuntimeException('ZIP not found: ' . $zipPath);
        }

        $tmpDir = sys_get_temp_dir() . '/mp_zip_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0775, true);

        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) {
            throw new \RuntimeException('Failed to open ZIP for processing');
        }

        $hasBackslash = false;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            if (! $stat) {
                continue;
            }
            if (strpos($stat['name'], '\\') !== false) {
                $hasBackslash = true;
                break;
            }
        }
        $zip->extractTo($tmpDir);
        $zip->close();

        if ($hasBackslash) {
            $this->normalizeFilesystemPaths($tmpDir);
        }

        $marketplaceUrl = $this->resolveMarketplaceUrl();

        $obfuscated = 0;
        $injected   = 0;
        $total      = 0;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpDir, FilesystemIterator::SKIP_DOTS)
        );

        foreach ($it as $file) {
            if (! $file->isFile()) {
                continue;
            }
            $total++;
            if (strtolower($file->getExtension()) !== 'php') {
                continue;
            }

            // Injeta a URL do marketplace no lugar do placeholder, em qualquer
            // .php que o contenha. Roda antes da ofuscação pra garantir que a
            // string literal ainda esteja legível no fonte.
            if ($marketplaceUrl !== '') {
                $raw = @file_get_contents($file->getPathname());
                if (is_string($raw) && str_contains($raw, self::MARKETPLACE_URL_PLACEHOLDER)) {
                    $replaced = str_replace(self::MARKETPLACE_URL_PLACEHOLDER, $marketplaceUrl, $raw);
                    @file_put_contents($file->getPathname(), $replaced);
                    $injected++;
                }
            }

            if (! $obfuscate) {
                continue;
            }

            $stripped = @php_strip_whitespace($file->getPathname());
            if ($stripped !== false && $stripped !== '' && str_starts_with(ltrim($stripped), '<?php')) {
                @file_put_contents($file->getPathname(), $stripped);
                $obfuscated++;
            }
        }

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
            'injected_count'   => $injected,
            'total_files'      => $total,
            'marketplace_url'  => $marketplaceUrl,
        ];
    }

    protected function resolveMarketplaceUrl(): string
    {
        try {
            $url = method_exists($this->config, 'url') ? (string) $this->config->url() : '';
            return rtrim($url, '/');
        } catch (\Throwable) {
            return '';
        }
    }

    protected function normalizeFilesystemPaths(string $dir): void
    {
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $file) {
            if (! $file->isFile()) {
                continue;
            }
            $name = $file->getFilename();
            if (strpos($name, '\\') === false) {
                continue;
            }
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
            if ($entry === '.' || $entry === '..') {
                continue;
            }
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
        if (! is_dir($dir)) {
            return;
        }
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
