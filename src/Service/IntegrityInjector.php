<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Psr\Log\LoggerInterface;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class IntegrityInjector
{
    public const INJECTION_RATIO = 0.35;
    public const MIN_INJECTIONS  = 4;

    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    /**
     * @param bool $compactManifest aplica `php_strip_whitespace` no manifesto
     *                              gerado. Seguro: ele fica fora do próprio mapa.
     */
    public function inject(string $extensionRoot, bool $compactManifest = false): array
    {
        if (! is_dir($extensionRoot)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null, 'file' => null];
        }

        $phpFiles = $this->collectPhpFiles($extensionRoot);
        if (empty($phpFiles)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null, 'file' => null];
        }

        $nsHash    = bin2hex(random_bytes(6));
        $namespace = 'MpIntegrity_' . $nsHash;
        $checkFn   = '_c' . substr(bin2hex(random_bytes(3)), 0, 5);

        $integrityDir = $extensionRoot . '/.marketplace';
        if (! is_dir($integrityDir)) @mkdir($integrityDir, 0775, true);
        $integrityFile = $integrityDir . '/integrity_' . $nsHash . '.php';
        @file_put_contents($integrityFile, "<?php\nnamespace $namespace;\n");

        $candidates = array_filter($phpFiles, function ($f) use ($extensionRoot) {
            $rel = $this->relativePath($extensionRoot, $f);
            return strpos($rel, '.marketplace/') !== 0;
        });
        $candidates = array_values($candidates);
        shuffle($candidates);

        $count = max(self::MIN_INJECTIONS, (int) ceil(count($candidates) * self::INJECTION_RATIO));
        $count = min($count, count($candidates));

        $injected = 0;
        for ($i = 0; $i < $count; $i++) {
            if ($this->injectIntoFile($candidates[$i], $namespace, $checkFn, $integrityFile)) {
                $injected++;
            }
        }

        $hashes = $this->hashTree($extensionRoot, $phpFiles);
        [$mapB64, $aggregateSalt] = $this->encodeMap($hashes, basename($integrityFile), $namespace);

        $stub = $this->buildIntegrityStub($namespace, $checkFn, $mapB64, $aggregateSalt);
        @file_put_contents($integrityFile, $stub);

        if ($compactManifest) {
            $stripped = @php_strip_whitespace($integrityFile);
            if ($stripped !== '' && str_starts_with(ltrim($stripped), '<?php')) {
                @file_put_contents($integrityFile, $stripped);
            }
        }

        return [
            'hashed'    => count($hashes),
            'injected'  => $injected,
            'namespace' => $namespace,
            'file'      => $integrityFile,
        ];
    }

    /**
     * Recalcula o mapa de hashes de uma árvore que JÁ passou por `inject()`.
     *
     * O mapa precisa refletir os bytes exatos que o comprador recebe. Qualquer
     * etapa que reescreva PHP depois do `inject()` (marca d'água por download,
     * reparo de ZIPs antigos) deixa o mapa velho, e o primeiro arquivo com
     * loader que carregar seta `__mp_integrity_violated` — a extensão morre
     * em silêncio sem nem consultar a licença. Quem muta depois, chama isto.
     *
     * @return array{hashed:int, file:?string}
     */
    public function rehash(string $extensionRoot): array
    {
        $manifest = $this->readManifest($extensionRoot);
        if ($manifest === null) {
            return ['hashed' => 0, 'file' => null];
        }
        [$integrityFile, $namespace, $stub] = $manifest;

        $hashes = $this->hashTree($extensionRoot, $this->collectPhpFiles($extensionRoot));
        [$mapB64, $aggregateSalt] = $this->encodeMap($hashes, basename($integrityFile), $namespace);

        $replaced = 0;
        $stub = preg_replace("/const\s+ENC\s*=\s*'[^']*'/", "const ENC = '$mapB64'", $stub, 1, $replaced);
        if (! is_string($stub) || $replaced !== 1) {
            return ['hashed' => 0, 'file' => null];
        }
        $stub = preg_replace("/const\s+SALT_FP\s*=\s*'[^']*'/", "const SALT_FP = '$aggregateSalt'", $stub, 1) ?? $stub;

        if (@file_put_contents($integrityFile, $stub) === false) {
            return ['hashed' => 0, 'file' => null];
        }

        return ['hashed' => count($hashes), 'file' => $integrityFile];
    }

    /**
     * Compara o mapa embutido com os bytes atuais da árvore, sem alterar nada.
     *
     * @return list<string>|null caminhos relativos divergentes (vazio = íntegro);
     *                           null quando não há manifesto legível
     */
    public function stale(string $extensionRoot): ?array
    {
        $manifest = $this->readManifest($extensionRoot);
        if ($manifest === null) return null;
        [$integrityFile, $namespace, $stub] = $manifest;

        if (! preg_match("/const\s+ENC\s*=\s*'([^']*)'/", $stub, $enc)) {
            return null;
        }

        $raw = base64_decode($enc[1], true);
        if (! is_string($raw) || $raw === '') return null;

        $key = hash('sha256', basename($integrityFile) . '|' . $namespace, true);
        $embedded = json_decode($this->xor($raw, $key), true);
        if (! is_array($embedded)) return null;

        $actual = $this->hashTree($extensionRoot, $this->collectPhpFiles($extensionRoot));

        $stale = [];
        foreach ($actual + $embedded as $rel => $_) {
            if (($actual[$rel] ?? null) !== ($embedded[$rel] ?? null)) {
                $stale[] = (string) $rel;
            }
        }
        sort($stale);

        return $stale;
    }

    /**
     * Localiza e lê o manifesto `.marketplace/integrity_<hash>.php` da árvore.
     *
     * @return array{0:string,1:string,2:string}|null [caminho, namespace, conteúdo]
     */
    protected function readManifest(string $extensionRoot): ?array
    {
        $found = glob($extensionRoot . '/.marketplace/integrity_*.php') ?: [];
        $integrityFile = $found[0] ?? null;
        if ($integrityFile === null
            || ! preg_match('/^integrity_([a-f0-9]+)\.php$/', basename($integrityFile), $m)) {
            return null;
        }

        // nosemgrep: flarum-v2-server-side-fetch -- $integrityFile é um path local devolvido por glob() (que não resolve URL wrappers) e validado pelo regex acima, nunca URL/input.
        $stub = @file_get_contents($integrityFile);
        if (! is_string($stub) || $stub === '') {
            return null;
        }

        return [$integrityFile, 'MpIntegrity_' . $m[1], $stub];
    }

    /**
     * @param  list<string> $phpFiles caminhos absolutos
     * @return array<string,string> caminho relativo → sha256 truncado em 32 chars
     */
    protected function hashTree(string $extensionRoot, array $phpFiles): array
    {
        $hashes = [];
        foreach ($phpFiles as $abs) {
            $rel = $this->relativePath($extensionRoot, $abs);
            if (str_starts_with($rel, '.marketplace/integrity_')) continue;
            $hash = @hash_file('sha256', $abs);
            if ($hash !== false) {
                $hashes[$rel] = substr($hash, 0, 32);
            }
        }
        return $hashes;
    }

    /**
     * @param  array<string,string> $hashes
     * @return array{0:string,1:string} [mapa XOR+base64, salt agregado]
     */
    protected function encodeMap(array $hashes, string $integrityBasename, string $namespace): array
    {
        $mapJson = (string) json_encode($hashes, JSON_UNESCAPED_SLASHES);
        $derivedKey = hash('sha256', $integrityBasename . '|' . $namespace, true);
        $mapB64 = base64_encode($this->xor($mapJson, $derivedKey));

        ksort($hashes);
        $aggregateSalt = hash('sha256', implode('|', $hashes));

        return [$mapB64, $aggregateSalt];
    }

    /**
     * Injeta um stub diversificado por arquivo. Os nomes de variável derivam
     * do caminho do arquivo, então uma remoção via regex global precisaria
     * de uma regra distinta por arquivo.
     */
    protected function injectIntoFile(string $absPath, string $namespace, string $checkFn, string $integrityFile): bool
    {
        $code = @file_get_contents($absPath);
        if (! is_string($code) || $code === '') return false;
        if (strpos($code, "/* @mp-i:") !== false) return false;

        $integrityName = basename($integrityFile);

        $sig = substr(hash('sha256', $absPath), 0, 8);
        $varD = '$_d' . substr($sig, 0, 4);
        $varI = '$_i' . substr($sig, 4, 4);
        $varF = '$_f' . substr($sig, 0, 4);
        $varP = '$_p' . substr($sig, 4, 4);

        $loader = "/* @mp-i:$sig */ (function() { "
            . "$varD = __DIR__; "
            . "for ($varI=0; $varI<10; $varI++) { "
            .     "$varF = $varD . '/.marketplace/$integrityName'; "
            .     "if (is_file($varF)) { require_once $varF; \\$namespace\\$checkFn(__FILE__); return; } "
            .     "$varP = dirname($varD); if ($varP === $varD) break; $varD = $varP; "
            . "} "
            . "\$GLOBALS['__mp_integrity_violated'] = true; "
            . "})();";

        if (preg_match('/^(<\?php\s*(?:\/\*.*?\*\/\s*)?(?:declare\s*\(.*?\)\s*;\s*)?)(namespace\s+[^;]+;\s*)?/s', $code, $m, PREG_OFFSET_CAPTURE)) {
            $insertPos = $m[0][1] + strlen($m[0][0]);
            $newCode = substr($code, 0, $insertPos) . "\n" . $loader . "\n" . substr($code, $insertPos);
            return (bool) @file_put_contents($absPath, $newCode);
        }

        return false;
    }

    protected function buildIntegrityStub(string $namespace, string $checkFn, string $mapB64, string $aggregateSalt): string
    {
        $saltVar = '__mp_int_salt_' . substr(strrchr($namespace, '_') ?: '_x', 1);
        return <<<PHP
<?php
namespace $namespace;

if (defined(__NAMESPACE__ . '\\\\LOADED')) return;
define(__NAMESPACE__ . '\\\\LOADED', true);

const ENC = '$mapB64';
const SALT_FP = '$aggregateSalt';

function _decodeMap(): ?array
{
    static \$cache = null;
    if (\$cache !== null) return \$cache ?: null;
    \$key = hash('sha256', basename(__FILE__) . '|' . __NAMESPACE__, true);
    \$enc = base64_decode(ENC, true);
    if (! is_string(\$enc) || \$enc === '') return null;
    \$out = '';
    \$kl = strlen(\$key);
    for (\$i = 0, \$l = strlen(\$enc); \$i < \$l; \$i++) {
        \$out .= \$enc[\$i] ^ \$key[\$i % \$kl];
    }
    \$json = json_decode(\$out, true);
    return \$cache = (is_array(\$json) ? \$json : false) ?: null;
}

function $checkFn(string \$file): void
{
    \$map = _decodeMap();
    if (\$map === null) {
        \$GLOBALS['__mp_integrity_violated'] = true;
        return;
    }
    \$root = dirname(__DIR__);
    \$rel  = str_replace('\\\\', '/', substr(\$file, strlen(\$root) + 1));
    \$expected = \$map[\$rel] ?? null;
    if (\$expected === null) return;
    \$actual = @hash_file('sha256', \$file);
    if (\$actual === false) return;
    if (substr(\$actual, 0, 32) !== \$expected) {
        \$GLOBALS['__mp_integrity_violated'] = true;
        return;
    }
    \$GLOBALS['$saltVar'] = SALT_FP;
}

PHP;
    }

    protected function xor(string $data, string $key): string
    {
        $out = '';
        $kl = strlen($key);
        for ($i = 0, $l = strlen($data); $i < $l; $i++) {
            $out .= $data[$i] ^ $key[$i % $kl];
        }
        return $out;
    }

    protected function collectPhpFiles(string $dir): array
    {
        $out = [];
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($it as $file) {
            if ($file->isFile() && strtolower($file->getExtension()) === 'php') {
                $out[] = $file->getPathname();
            }
        }
        return $out;
    }

    protected function relativePath(string $root, string $abs): string
    {
        $rootN = str_replace('\\', '/', rtrim($root, '/\\'));
        $absN  = str_replace('\\', '/', $abs);
        if (strpos($absN, $rootN . '/') === 0) {
            return substr($absN, strlen($rootN) + 1);
        }
        return $absN;
    }
}
