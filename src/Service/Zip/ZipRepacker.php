<?php

namespace Ramon\Marketplace\Service\Zip;

use Flarum\Foundation\Paths;
use ZipArchive;

/**
 * Reempacota o conteúdo de um `tmpDir` processado de volta no `zipPath`,
 * preservando estrutura de diretórios. Cleanup garantido em qualquer
 * caminho de saída (sucesso ou exceção).
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class ZipRepacker
{
    use ZipFsHelper;

    public function __construct(
        protected Paths $paths,
    ) {}

    /**
     * Substitui o ZIP original pela árvore em `$tmpDir` e limpa o tmp
     * em qualquer caminho de saída.
     *
     * @throws \RuntimeException quando ZipArchive::CREATE falha.
     */
    public function repack(string $zipPath, string $tmpDir): void
    {
        @unlink($zipPath);
        $newZip = new ZipArchive();
        if ($newZip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            $this->rrmdir($tmpDir);
            throw new \RuntimeException('Failed to create normalized ZIP');
        }
        $this->addDirectoryToZip($newZip, $tmpDir, '');
        $newZip->close();

        $this->rrmdir($tmpDir);
    }

    /**
     * Versão "best-effort" do repack — usada pelo `ZipWatermarker` onde
     * uma falha não deve abortar o request (o ZIP original já é válido).
     */
    public function repackOrSkip(string $zipPath, string $tmpDir): void
    {
        @unlink($zipPath);
        $newZip = new ZipArchive();
        if ($newZip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            $this->rrmdir($tmpDir);
            return;
        }
        $this->addDirectoryToZip($newZip, $tmpDir, '');
        $newZip->close();
        $this->rrmdir($tmpDir);
    }

    /**
     * Adiciona recursivamente o conteúdo de `$fullPath` ao ZIP open,
     * preservando estrutura relativa.
     */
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
}
