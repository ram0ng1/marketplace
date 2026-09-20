<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\Zip\LicenseStubInjector;
use Ramon\Marketplace\Service\Zip\ZipExtractor;
use Ramon\Marketplace\Service\Zip\ZipFsHelper;
use Ramon\Marketplace\Service\Zip\ZipRepacker;
use Ramon\Marketplace\Service\Zip\ZipWatermarker;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Orquestrador raso do pipeline de pós-processamento de ZIPs entregues ao
 * cliente. Cinco preocupações distintas — extração, injeção de stub de
 * licença, marca d'água, varredura PHP (placeholders + obfuscação), repack
 * — vivem em colaboradores dedicados em `Service\Zip\` para testabilidade
 * e isolamento de bugs:
 *
 *   - {@see ZipExtractor}       — descompacta + valida + normaliza + strip
 *   - {@see LicenseStubInjector} — gera `.marketplace/license.php` + wire
 *                                  inline ou shim no `extend.php`
 *   - {@see ZipWatermarker}     — fingerprint forense determinístico
 *   - {@see ZipRepacker}        — reempacota + cleanup
 *
 * Este orquestrador mantém só: `process()` (entrypoint principal),
 * `applyWatermark()` (proxy para o {@see ZipWatermarker}), e o sweep de
 * arquivos PHP (placeholders + `php_strip_whitespace`), que é o único
 * processamento de conteúdo que não cabe nos outros colaboradores.
 */
class ZipPostProcessor
{
    use ZipFsHelper;

    public const MARKETPLACE_URL_PLACEHOLDER = '{{MARKETPLACE_URL}}';

    public function __construct(
        protected LoggerInterface $logger,
        protected Config $config,
        protected IntegrityInjector $integrity,
        protected Paths $paths,
        protected ZipExtractor $extractor,
        protected ZipRepacker $repacker,
        protected LicenseStubInjector $licenseInjector,
        protected ZipWatermarker $watermarker,
    ) {}

    /**
     * @return array{normalized: bool, obfuscated_count: int, total_files: int, license_injected: bool}
     */
    public function process(string $zipPath, bool $obfuscate = true, ?string $packageName = null, bool $isSaas = false): array
    {
        if (! is_file($zipPath)) {
            throw new \RuntimeException('ZIP not found: ' . $zipPath);
        }

        $tmpDir = $this->resolveTmpBase() . '/mp_zip_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0700, true);

        $hasBackslash = $this->extractor->extract($zipPath, $tmpDir);
        if ($hasBackslash) {
            $this->extractor->normalizePaths($tmpDir);
        }

        $marketplaceUrl  = $this->resolveMarketplaceUrl();
        $extensionRoot   = $this->detectExtensionRoot($tmpDir);
        $licenseInjected = $this->licenseInjector->inject($tmpDir, $marketplaceUrl, $packageName, $isSaas);

        $this->extractor->stripUnwanted($extensionRoot);
        if ($extensionRoot !== $tmpDir) {
            $this->extractor->stripUnwanted($tmpDir);
        }

        [$obfuscated, $injected, $total] = $this->processPhpFiles($tmpDir, $marketplaceUrl, $obfuscate);

        // A integridade é a ÚLTIMA etapa que toca conteúdo PHP. O mapa de
        // hashes tem que bater com os bytes que o comprador recebe: quando
        // rodava ANTES do sweep acima, o `php_strip_whitespace` reescrevia
        // praticamente todo arquivo já hasheado e o pacote entregue se
        // auto-invalidava no primeiro arquivo com loader carregado.
        $integrityResult = $this->runIntegrityInjection($extensionRoot, $obfuscate);

        $this->repacker->repack($zipPath, $tmpDir);

        return [
            'normalized'       => $hasBackslash,
            'obfuscated_count' => $obfuscated,
            'injected_count'   => $injected,
            'total_files'      => $total,
            'marketplace_url'  => $marketplaceUrl,
            'license_injected' => $licenseInjected,
            'integrity'        => $integrityResult,
        ];
    }

    /**
     * Proxy ao {@see ZipWatermarker}. Mantido para preservar o contrato
     * público histórico (callers em `ComposerPersonalizer` etc).
     */
    public function applyWatermark(string $zipPath, string $licenseKey, ?int $userId = null, ?int $stableSeed = null): void
    {
        $this->watermarker->apply($zipPath, $licenseKey, $userId, $stableSeed);
    }

    /** @return array{hashed:int, injected:int, namespace:?string, file:?string} */
    protected function runIntegrityInjection(string $extensionRoot, bool $obfuscate): array
    {
        try {
            return $this->integrity->inject($extensionRoot, $obfuscate);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] integrity injection failed: '.$e->getMessage());
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null, 'file' => null];
        }
    }

    /**
     * Sweep dos arquivos PHP: injeta o placeholder de URL do marketplace e
     * (opcionalmente) ofusca via `php_strip_whitespace`. Único processamento
     * de CONTEÚDO PHP que sobra no orquestrador — o resto (AST injection no
     * extend.php) vive no {@see LicenseStubInjector}.
     *
     * @return array{0:int,1:int,2:int} [obfuscated_count, injected_count, total_files]
     */
    protected function processPhpFiles(string $tmpDir, string $marketplaceUrl, bool $obfuscate): array
    {
        $obfuscated = 0;
        $injected   = 0;
        $total      = 0;

        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpDir, FilesystemIterator::SKIP_DOTS)
        );

        foreach ($it as $file) {
            if (! $file->isFile()) continue;
            $total++;
            if (strtolower($file->getExtension()) !== 'php') continue;

            // §54-allowed: a varredura opera sobre a árvore extraída em
            // disco e `php_strip_whitespace` exige um caminho nativo; os
            // demais acessos acompanham. Falhas de ESCRITA não podem ser
            // engolidas — um placeholder não substituído seria entregue ao
            // comprador (vazando `{{MARKETPLACE_URL}}` literal no artefato).
            if ($marketplaceUrl !== '') {
                $raw = @file_get_contents($file->getPathname());
                if ($raw === false) {
                    $this->logger->warning(
                        '[marketplace] could not read PHP file for URL injection: '
                        .$file->getPathname()
                    );
                } elseif (str_contains($raw, self::MARKETPLACE_URL_PLACEHOLDER)) {
                    $replaced = str_replace(self::MARKETPLACE_URL_PLACEHOLDER, $marketplaceUrl, $raw);
                    if (@file_put_contents($file->getPathname(), $replaced) === false) {
                        throw new \RuntimeException(
                            'Marketplace URL injection failed to write: '.$file->getPathname()
                        );
                    }
                    $injected++;
                }
            }

            if (! $obfuscate) continue;

            $stripped = @php_strip_whitespace($file->getPathname());
            if ($stripped !== false && $stripped !== '' && str_starts_with(ltrim($stripped), '<?php')) {
                // Falha de obfuscação é não-crítica: o PHP original já é
                // válido e entregável — registra um aviso e segue.
                if (@file_put_contents($file->getPathname(), $stripped) === false) {
                    $this->logger->warning(
                        '[marketplace] obfuscation skipped, write failed: '
                        .$file->getPathname()
                    );
                } else {
                    $obfuscated++;
                }
            }
        }

        return [$obfuscated, $injected, $total];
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
}
