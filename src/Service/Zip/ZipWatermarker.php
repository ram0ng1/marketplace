<?php

namespace Ramon\Marketplace\Service\Zip;

use FilesystemIterator;
use Flarum\Foundation\Paths;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\IntegrityInjector;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

/**
 * Aplica marca d'água forense (@ext-fp:...) em até 3 arquivos PHP do ZIP
 * personalizado, permitindo identificar a origem do leak se um ZIP vazar.
 *
 * Idempotente: se o ZIP já contém o marcador esperado, retorna sem
 * reescrita — o cache personalizado serve o download imediato nas chamadas
 * subsequentes. Use `$stableSeed` (ex.: timestamp de `delivered_at`) para
 * garantir que o fingerprint não mude entre downloads do mesmo cliente.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class ZipWatermarker
{
    use ZipFsHelper;

    public function __construct(
        protected LoggerInterface $logger,
        protected Paths $paths,
        protected ZipExtractor $extractor,
        protected ZipRepacker $repacker,
        protected IntegrityInjector $integrity,
    ) {}

    /**
     * Aplica fingerprint determinístico em até 3 arquivos PHP do ZIP.
     * No-op se o ZIP não existe ou já tem o marcador esperado.
     */
    public function apply(string $zipPath, string $licenseKey, ?int $userId = null, ?int $stableSeed = null): void
    {
        if (! is_file($zipPath)) return;

        $fp = $this->buildFingerprint($licenseKey, $userId, $stableSeed);

        if ($this->zipContainsMarker($zipPath, $fp)) return;

        $tmpDir = $this->resolveTmpBase() . '/mp_wm_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0700, true);

        try {
            $this->extractor->extract($zipPath, $tmpDir);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] watermark: extract rejected: ' . $e->getMessage());
            $this->rrmdir($tmpDir);
            return;
        }

        $phpFiles = $this->collectPhpFiles($tmpDir);
        if (empty($phpFiles)) {
            $this->rrmdir($tmpDir);
            return;
        }

        $picked = $this->pickDeterministicFiles($phpFiles, $licenseKey, $userId, $stableSeed);
        $this->stampFiles($picked, $fp);

        // O carimbo muda bytes de arquivos já cobertos pelo mapa de
        // integridade; sem recalcular, um arquivo carimbado que também tenha
        // loader derruba a extensão do comprador. De quebra, o próprio
        // fingerprint passa a ser protegido contra remoção.
        $this->integrity->rehash($this->detectExtensionRoot($tmpDir));

        $this->repacker->repackOrSkip($zipPath, $tmpDir);
    }

    /**
     * Constrói o fingerprint determinístico — derivado de licenseKey + userId
     * + stableSeed. Igual entre downloads do mesmo cliente; diferente entre
     * licenças/usuários distintos.
     */
    protected function buildFingerprint(string $licenseKey, ?int $userId, ?int $stableSeed): string
    {
        return sprintf(
            '@ext-fp:%s-uid%s-%s',
            substr(hash('sha256', $licenseKey), 0, 12),
            $userId !== null ? (string) $userId : 'na',
            substr(hash('sha256', $licenseKey . '|' . ($userId ?? 'na') . '|' . ($stableSeed ?? 0)), 0, 12)
        );
    }

    /**
     * Idempotency check rápido (lê só 512 bytes por entry PHP). Evita
     * desempacotar/reembrulhar quando o ZIP já está marcado para este cliente.
     */
    public function zipContainsMarker(string $zipPath, string $marker): bool
    {
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            return false;
        }
        try {
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = $zip->getNameIndex($i);
                if (! is_string($name) || $name === '') continue;
                if (strtolower(pathinfo($name, PATHINFO_EXTENSION)) !== 'php') continue;
                $body = $zip->getFromIndex($i, 512);
                if (is_string($body) && str_contains($body, $marker)) {
                    return true;
                }
            }
            return false;
        } finally {
            $zip->close();
        }
    }

    /** @return list<string> caminhos absolutos de todos os arquivos `.php` em `$tmpDir`. */
    protected function collectPhpFiles(string $tmpDir): array
    {
        $phpFiles = [];
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpDir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $f) {
            if ($f->isFile() && strtolower($f->getExtension()) === 'php') {
                $phpFiles[] = $f->getPathname();
            }
        }
        sort($phpFiles);
        return $phpFiles;
    }

    /**
     * Pick determinístico: cursor inicia em `hash mod count`, anda em passos
     * fixos. Mesmo licenseKey+userId+seed → mesmos arquivos selecionados →
     * fingerprint estável entre downloads.
     *
     * @param list<string> $phpFiles
     * @return list<string>
     */
    protected function pickDeterministicFiles(array $phpFiles, string $licenseKey, ?int $userId, ?int $stableSeed): array
    {
        $deterministicSeed = (int) hexdec(substr(hash('sha256', $licenseKey . '|' . ($userId ?? 'na') . '|' . ($stableSeed ?? 0)), 0, 8));
        $count  = min(3, count($phpFiles));
        $picked = [];
        $cursor = $deterministicSeed % count($phpFiles);
        $step = max(1, intdiv(count($phpFiles), max(1, $count)));
        for ($i = 0; $i < $count; $i++) {
            $picked[] = $phpFiles[$cursor];
            $cursor = ($cursor + $step) % count($phpFiles);
        }
        return $picked;
    }

    /** Insere o comentário fingerprint após o `<?php` open-tag de cada arquivo selecionado. */
    protected function stampFiles(array $picked, string $fp): void
    {
        foreach ($picked as $path) {
            $code = @file_get_contents($path);
            if (! is_string($code)) continue;
            if (str_contains($code, $fp)) continue;
            $code = preg_replace('/^(<\?php\s*)/', "$1\n/* $fp */\n", $code, 1);
            @file_put_contents($path, $code);
        }
    }
}
