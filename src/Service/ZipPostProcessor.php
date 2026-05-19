<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Flarum\Foundation\Config;
use Flarum\Foundation\Paths;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\IntegrityInjector;
use Ramon\Marketplace\Service\LicenseSigner;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

class ZipPostProcessor
{
    public const MARKETPLACE_URL_PLACEHOLDER = '{{MARKETPLACE_URL}}';

    public const LICENSE_DIR_IN_ZIP = '.marketplace';

    public const LICENSE_REQUIRE_MARKER = '/* @marketplace-license-injected */';

    public function __construct(
        protected LoggerInterface $logger,
        protected Config $config,
        protected LicenseSigner $signer,
        protected IntegrityInjector $integrity,
        protected Paths $paths,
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

        $hasBackslash = $this->extractAndValidate($zipPath, $tmpDir);

        if ($hasBackslash) {
            $this->normalizeFilesystemPaths($tmpDir);
        }

        $marketplaceUrl  = $this->resolveMarketplaceUrl();
        $extensionRoot   = $this->detectExtensionRoot($tmpDir);
        $licenseInjected = $this->injectLicenseValidator($tmpDir, $marketplaceUrl, $packageName, $isSaas);

        $this->stripUnwantedFiles($extensionRoot);
        if ($extensionRoot !== $tmpDir) {
            $this->stripUnwantedFiles($tmpDir);
        }

        $integrityResult = $this->runIntegrityInjection($extensionRoot);

        [$obfuscated, $injected, $total] = $this->processPhpFiles($tmpDir, $marketplaceUrl, $obfuscate);

        $this->repackZip($zipPath, $tmpDir);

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
     * Abre o ZIP, valida entries (zip-slip / zip-bomb / stream wrappers),
     * extrai pra `$tmpDir` e confirma que nada escapou da sandbox.
     *
     * @return bool true quando há entries com `\\` (precisa de normalização posterior).
     */
    protected function extractAndValidate(string $zipPath, string $tmpDir): bool
    {
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            throw new \RuntimeException('Failed to open ZIP for processing');
        }

        $hasBackslash = $this->validateZipEntries($zip);
        $zip->extractTo($tmpDir);
        $zip->close();

        $tmpReal = realpath($tmpDir) ?: $tmpDir;
        $iter = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($tmpReal, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::SELF_FIRST
        );
        foreach ($iter as $f) {
            $real = realpath($f->getPathname());
            if ($real === false || ! str_starts_with($real . DIRECTORY_SEPARATOR, $tmpReal . DIRECTORY_SEPARATOR)) {
                $this->rrmdir($tmpDir);
                throw new \RuntimeException('Refused: extracted file escaped tmpDir');
            }
        }

        return $hasBackslash;
    }

    /** @return array{hashed:int, injected:int, namespace:?string} */
    protected function runIntegrityInjection(string $extensionRoot): array
    {
        try {
            return $this->integrity->inject($extensionRoot);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] integrity injection failed: '.$e->getMessage());
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }
    }

    /**
     * Itera os arquivos PHP do diretório, injeta o placeholder de URL do
     * marketplace e (opcionalmente) ofusca via `php_strip_whitespace`.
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

            if ($marketplaceUrl !== '') {
                $raw = @file_get_contents($file->getPathname());
                if (is_string($raw) && str_contains($raw, self::MARKETPLACE_URL_PLACEHOLDER)) {
                    $replaced = str_replace(self::MARKETPLACE_URL_PLACEHOLDER, $marketplaceUrl, $raw);
                    @file_put_contents($file->getPathname(), $replaced);
                    $injected++;
                }
            }

            if (! $obfuscate) continue;

            $stripped = @php_strip_whitespace($file->getPathname());
            if ($stripped !== false && $stripped !== '' && str_starts_with(ltrim($stripped), '<?php')) {
                @file_put_contents($file->getPathname(), $stripped);
                $obfuscated++;
            }
        }

        return [$obfuscated, $injected, $total];
    }

    /**
     * Substitui o ZIP original pela árvore processada em `$tmpDir` e
     * limpa o diretório temporário em qualquer caminho de saída.
     */
    protected function repackZip(string $zipPath, string $tmpDir): void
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
     * Aplica marca d'água forense (@ext-fp:...) em até 3 arquivos PHP do ZIP
     * personalizado. Idempotente: se o ZIP já contém o marcador esperado,
     * retorna sem reescrita — o cache personalizado serve o download imediato
     * nas chamadas subsequentes. Use `$stableSeed` (ex.: timestamp de
     * `delivered_at`) para garantir que o fingerprint não mude entre downloads
     * do mesmo cliente e mantenha o cache válido.
     */
    public function applyWatermark(string $zipPath, string $licenseKey, ?int $userId = null, ?int $stableSeed = null): void
    {
        if (! is_file($zipPath)) return;

        $fp = sprintf(
            '@ext-fp:%s-uid%s-%s',
            substr(hash('sha256', $licenseKey), 0, 12),
            $userId !== null ? (string) $userId : 'na',
            substr(hash('sha256', $licenseKey . '|' . ($userId ?? 'na') . '|' . ($stableSeed ?? 0)), 0, 12)
        );

        if ($this->zipContainsMarker($zipPath, $fp)) {
            return;
        }

        $base = $this->resolveTmpBase();
        $tmpDir = $base . '/mp_wm_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0700, true);

        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            @rmdir($tmpDir);
            return;
        }
        try {
            $this->validateZipEntries($zip);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] watermark: entry validation rejected: ' . $e->getMessage());
            @rmdir($tmpDir);
            return;
        }
        $zip->extractTo($tmpDir);
        $zip->close();

        $tmpReal = realpath($tmpDir) ?: $tmpDir;
        $iter = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpReal, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST
        );
        foreach ($iter as $f) {
            $real = realpath($f->getPathname());
            if ($real === false || ! str_starts_with($real . DIRECTORY_SEPARATOR, $tmpReal . DIRECTORY_SEPARATOR)) {
                $this->logger->warning('[marketplace] watermark: extracted file escaped tmpDir');
                $this->rrmdir($tmpDir);
                return;
            }
        }

        $phpFiles = [];
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpDir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $f) {
            if ($f->isFile() && strtolower($f->getExtension()) === 'php') {
                $phpFiles[] = $f->getPathname();
            }
        }
        if (empty($phpFiles)) {
            $this->rrmdir($tmpDir);
            return;
        }

        sort($phpFiles);
        $deterministicSeed = (int) hexdec(substr(hash('sha256', $licenseKey . '|' . ($userId ?? 'na') . '|' . ($stableSeed ?? 0)), 0, 8));
        $count = min(3, count($phpFiles));
        $picked = [];
        $cursor = $deterministicSeed % count($phpFiles);
        $step = max(1, intdiv(count($phpFiles), max(1, $count)));
        for ($i = 0; $i < $count; $i++) {
            $picked[] = $phpFiles[$cursor];
            $cursor = ($cursor + $step) % count($phpFiles);
        }

        foreach ($picked as $path) {
            $code = @file_get_contents($path);
            if (! is_string($code)) continue;
            if (str_contains($code, $fp)) continue;
            $code = preg_replace('/^(<\?php\s*)/', "$1\n/* $fp */\n", $code, 1);
            @file_put_contents($path, $code);
        }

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

    protected function zipContainsMarker(string $zipPath, string $marker): bool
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

    protected function injectLicenseValidator(string $rootDir, string $marketplaceUrl, ?string $packageName, bool $isSaas = false): bool
    {
        if (! $packageName) {
            return false;
        }

        $tplPath = __DIR__ . '/templates/license-stub.php.tpl';
        if (! is_file($tplPath)) {
            $this->logger->warning('[marketplace] license-stub template missing, skipping injection');
            return false;
        }

        $extensionRoot = $this->detectExtensionRoot($rootDir);

        $licenseDir = $extensionRoot . '/' . self::LICENSE_DIR_IN_ZIP;
        if (! is_dir($licenseDir)) @mkdir($licenseDir, 0775, true);

        $tpl = (string) @file_get_contents($tplPath);
        $signaturePublicKey = $this->signer->publicKeyBase64();

        $tpl = strtr($tpl, [
            '{{MARKETPLACE_URL}}'         => $marketplaceUrl ?: '',
            '{{PACKAGE_NAME}}'            => $packageName ?: 'unknown/unknown',
            '{{GENERATED_AT}}'            => gmdate('Y-m-d\TH:i:s\Z'),
            '{{NAMESPACE_HASH}}'          => substr(hash('sha256', ($packageName ?? '') . '|' . $marketplaceUrl), 0, 12),
            '{{IS_SAAS}}'                 => $isSaas ? '1' : '0',
            '{{SIGNATURE_PUBLIC_KEY}}'    => $signaturePublicKey,
            '{{CACHE_HMAC_SALT}}'         => substr(hash('sha256', 'mp.cache|' . ($packageName ?? '') . '|' . $marketplaceUrl), 0, 16),
        ]);

        $licenseFile = $licenseDir . '/license.php';
        @file_put_contents($licenseFile, $tpl);

        $stripped = @php_strip_whitespace($licenseFile);
        if (is_string($stripped) && $stripped !== '') {
            @file_put_contents($licenseFile, $stripped);
        }

        $extendPath = $extensionRoot . '/extend.php';
        if (is_file($extendPath)) {
            $current = (string) @file_get_contents($extendPath);
            if (! str_contains($current, self::LICENSE_REQUIRE_MARKER)) {
                $nsHash = substr(hash('sha256', ($packageName ?? '') . '|' . $marketplaceUrl), 0, 12);
                $injected = $this->tryInjectInline($current, $nsHash);
                if ($injected !== null) {
                    @file_put_contents($extendPath, $injected);
                } else {
                    $this->logger->info('[marketplace] inline injection skipped, falling back to shim for ' . ($packageName ?? '?'));
                    $originalPath = $extensionRoot . '/extend.original.php';
                    @rename($extendPath, $originalPath);
                    $shim = "<?php\n"
                        . self::LICENSE_REQUIRE_MARKER . "\n"
                        . "require_once __DIR__ . '/" . self::LICENSE_DIR_IN_ZIP . "/license.php';\n"
                        . "\$mp_extenders = require __DIR__ . '/extend.original.php';\n"
                        . "return \\MpLicense_" . $nsHash . "\\gate(is_array(\$mp_extenders) ? \$mp_extenders : []);\n";
                    @file_put_contents($extendPath, $shim);
                }
            }
        }

        return true;
    }

    protected function tryInjectInline(string $code, string $nsHash): ?string
    {
        if (! function_exists('token_get_all')) return null;

        $tokens = @token_get_all($code, TOKEN_PARSE);
        if (! is_array($tokens) || count($tokens) < 3) return null;

        $points = $this->findInjectionPoints($tokens, $code);
        if ($points === null) return null;

        $exprText = substr($code, $points['exprStartByte'], $points['semiByte'] - $points['exprStartByte']);
        $wrapped  = '\\MpLicense_' . $nsHash . '\\gate(' . $exprText . ')';

        $injection = "\n" . self::LICENSE_REQUIRE_MARKER
                   . "\nrequire_once __DIR__ . '/" . self::LICENSE_DIR_IN_ZIP . "/license.php';\n";

        $newCode = substr($code, 0, $points['exprStartByte'])
                 . $wrapped
                 . substr($code, $points['semiByte']);

        if ($points['injectAfterEndByte'] > $points['exprStartByte']) {
            return null;
        }
        $newCode = substr($newCode, 0, $points['injectAfterEndByte'])
                 . $injection
                 . substr($newCode, $points['injectAfterEndByte']);

        $check = @token_get_all($newCode, TOKEN_PARSE);
        if (! is_array($check) || count($check) < 3) return null;

        return $newCode;
    }

    /**
     * Caminha a stream de tokens identificando os pontos de byte onde a
     * injeção pode acontecer com segurança no `extend.php` da extensão.
     *
     * Devolve null quando a estrutura esperada (open-tag + return + ;)
     * não é encontrada — o caller deve usar o fallback shim nesse caso.
     *
     * @param  list<array{0:int,1:string,2:int}|string> $tokens
     * @return array{exprStartByte:int, semiByte:int, injectAfterEndByte:int}|null
     */
    protected function findInjectionPoints(array $tokens, string $code): ?array
    {
        $offsets = [];
        $byteOffset = 0;
        foreach ($tokens as $i => $tok) {
            $offsets[$i] = $byteOffset;
            $text = is_array($tok) ? $tok[1] : $tok;
            $byteOffset += strlen($text);
        }

        $depth = 0;
        $openTagEndIdx = null;
        $lastTopLevelStmtEndIdx = null;
        $returnIdx = null;
        $semiIdx = null;
        $insideNsOrUse = false;
        $count = count($tokens);

        for ($i = 0; $i < $count; $i++) {
            $tok = $tokens[$i];

            if (is_string($tok)) {
                if ($tok === '{')      { $depth++; continue; }
                if ($tok === '}')      { $depth--; continue; }
                if ($tok === ';' && $depth === 0) {
                    if ($insideNsOrUse) {
                        $lastTopLevelStmtEndIdx = $i;
                        $insideNsOrUse = false;
                    }
                    if ($returnIdx !== null) {
                        $semiIdx = $i;
                        break;
                    }
                }
                continue;
            }

            $tid = $tok[0];
            if ($tid === T_OPEN_TAG && $openTagEndIdx === null) {
                $openTagEndIdx = $i;
                continue;
            }
            if ($depth !== 0) continue;
            if ($tid === T_NAMESPACE || $tid === T_USE) {
                $insideNsOrUse = true;
            } elseif ($tid === T_RETURN && $returnIdx === null) {
                $returnIdx = $i;
            }
        }

        if ($returnIdx === null || $semiIdx === null || $openTagEndIdx === null) {
            return null;
        }
        if ($returnIdx >= $semiIdx) return null;

        $injectAfterIdx = $lastTopLevelStmtEndIdx ?? $openTagEndIdx;
        $injectAfterEndByte = $offsets[$injectAfterIdx] + strlen(
            is_array($tokens[$injectAfterIdx]) ? $tokens[$injectAfterIdx][1] : $tokens[$injectAfterIdx]
        );

        $exprStartIdx = $returnIdx + 1;
        while ($exprStartIdx < $semiIdx
               && is_array($tokens[$exprStartIdx])
               && in_array($tokens[$exprStartIdx][0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) {
            $exprStartIdx++;
        }

        return [
            'exprStartByte'      => $offsets[$exprStartIdx],
            'semiByte'           => $offsets[$semiIdx],
            'injectAfterEndByte' => $injectAfterEndByte,
        ];
    }

    /**
     * Localiza a raiz da extensão dentro da árvore extraída. Devolve o subdir
     * que contém `extend.php` ou `composer.json`; cai em `$rootDir` se nenhum
     * for encontrado.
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

    protected function resolveTmpBase(): string
    {
        $base = $this->paths->storage . '/marketplace/.tmp';
        if (! is_dir($base)) @mkdir($base, 0700, true);
        if (is_dir($base) && is_writable($base)) return $base;
        return sys_get_temp_dir();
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
    protected function validateZipEntries(ZipArchive $zip): bool
    {
        $entryLimit   = 50  * 1024 * 1024;
        $totalLimit   = 300 * 1024 * 1024;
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

    protected function stripUnwantedFiles(string $dir): void
    {
        $dirsToStrip = [
            'js/src',
            'js/node_modules',
            'node_modules',
            'tests',
            'test',
            '.git',
            '.github',
            '.idea',
            '.vscode',
            '.husky',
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
            'phpunit.xml',
            'phpunit.xml.dist',
            '.editorconfig',
            '.gitignore',
            '.gitattributes',
            '.styleci.yml',
            '.eslintrc',
            '.eslintrc.json',
            '.prettierrc',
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
