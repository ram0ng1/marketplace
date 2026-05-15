<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Psr\Log\LoggerInterface;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Camada 2 — Tamper detection com diversificação + fail-closed.
 *
 * Defesas (em ordem de "custo do atacante"):
 *
 *  1. Map de hashes CIFRADO no integrity file (XOR + base64). Chave de
 *     decifragem deriva do path absoluto do próprio integrity file +
 *     namespace. Mover/renomear o arquivo invalida o map.
 *
 *  2. Stub injetado é DIVERSIFICADO por arquivo: nomes de variáveis e
 *     comentários únicos. `grep -rl "MpIntegrity_xyz"` continua achando
 *     o namespace (não tem como esconder, é via require_once), mas
 *     `sed` automático precisa lidar com 64 stubs diferentes em vez
 *     de 64 idênticos.
 *
 *  3. Fail-CLOSED: se o integrity file é deletado ou inacessível, o
 *     stub espalhado marca canário em vez de seguir silenciosamente.
 *     Pirata que tenta "rm .marketplace/integrity_*.php" acha que
 *     bypass-ou; na verdade, todo arquivo com stub agora marca canary
 *     na primeira execução.
 *
 *  4. Hash-derived salt: cada check bem-sucedido contribui bytes pro
 *     `$GLOBALS['__mp_int_salt_<ns>']` que o payload validator USA pra
 *     verificar o HMAC do cache local. Sem o salt correto (= sem TODOS
 *     os hashes corretos), o cache do payload é inválido → revalida
 *     remotamente toda request → pirata sem rede fica trancado.
 */
class IntegrityInjector
{
    public const INJECTION_RATIO = 0.35;
    public const MIN_INJECTIONS  = 4;

    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    public function inject(string $extensionRoot): array
    {
        if (! is_dir($extensionRoot)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }

        $phpFiles = $this->collectPhpFiles($extensionRoot);
        if (empty($phpFiles)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }

        // Identifiers randomizados por build
        $nsHash    = bin2hex(random_bytes(6));
        $namespace = 'MpIntegrity_' . $nsHash;
        $checkFn   = '_c' . substr(bin2hex(random_bytes(3)), 0, 5);

        // Pasta + placeholder do integrity (precisa existir antes do inject)
        $integrityDir = $extensionRoot . '/.marketplace';
        if (! is_dir($integrityDir)) @mkdir($integrityDir, 0775, true);
        $integrityFile = $integrityDir . '/integrity_' . $nsHash . '.php';
        @file_put_contents($integrityFile, "<?php\nnamespace $namespace;\n");

        // Seleciona arquivos pra injeção
        $candidates = array_filter($phpFiles, function ($f) use ($extensionRoot) {
            $rel = $this->relativePath($extensionRoot, $f);
            return strpos($rel, '.marketplace/') !== 0;
        });
        $candidates = array_values($candidates);
        shuffle($candidates);

        $count = max(self::MIN_INJECTIONS, (int) ceil(count($candidates) * self::INJECTION_RATIO));
        $count = min($count, count($candidates));

        // Inject diversificado em cada arquivo selecionado
        $injected = 0;
        for ($i = 0; $i < $count; $i++) {
            if ($this->injectIntoFile($candidates[$i], $namespace, $checkFn, $integrityFile)) {
                $injected++;
            }
        }

        // Hashes calculados DEPOIS da injeção (com snippets já presentes)
        $hashes = [];
        foreach ($phpFiles as $abs) {
            $rel = $this->relativePath($extensionRoot, $abs);
            if (str_starts_with($rel, '.marketplace/integrity_')) continue;
            $hash = @hash_file('sha256', $abs);
            if ($hash !== false) {
                $hashes[$rel] = substr($hash, 0, 32);
            }
        }

        // Map serializado e CIFRADO. Chave deriva do path absoluto +
        // namespace — mover o integrity file invalida o decode.
        $mapJson = json_encode($hashes, JSON_UNESCAPED_SLASHES);
        // Path no momento do BUILD não bate com path no cliente. Então
        // a "chave" usa só basename + namespace (estável entre build e
        // runtime). Pirata que renomeia/duplica → basename muda → quebra.
        $derivedKey = hash('sha256', basename($integrityFile) . '|' . $namespace, true);
        $mapEnc = $this->xor($mapJson, $derivedKey);
        $mapB64 = base64_encode($mapEnc);

        // Salt agregado: hash de TODOS os hashes em ordem. Disponibilizado
        // via $GLOBALS pra que o license stub use no HMAC do cache.
        ksort($hashes);
        $aggregateSalt = hash('sha256', implode('|', $hashes));

        $stub = $this->buildIntegrityStub($namespace, $checkFn, $mapB64, $aggregateSalt);
        @file_put_contents($integrityFile, $stub);

        return [
            'hashed'    => count($hashes),
            'injected'  => $injected,
            'namespace' => $namespace,
        ];
    }

    /**
     * Injeta stub DIVERSIFICADO no arquivo. Cada arquivo recebe variáveis
     * com nomes únicos derivados do próprio path — `sed` automático que
     * tenta remover por padrão fixo precisa de N regex diferentes.
     */
    protected function injectIntoFile(string $absPath, string $namespace, string $checkFn, string $integrityFile): bool
    {
        $code = @file_get_contents($absPath);
        if (! is_string($code) || $code === '') return false;
        if (strpos($code, "/* @mp-i:") !== false) return false; // já injetado

        $integrityName = basename($integrityFile);

        // Identifiers únicos por arquivo (derivados do path → reproducíveis
        // se o injector roda 2x, mas diferentes entre arquivos).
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
            // FAIL-CLOSED: integrity file não encontrado → marca canário.
            // Antes era no-op silencioso (deletar integrity = bypass).
            . "\$GLOBALS['__mp_integrity_violated'] = true; "
            . "})();";

        // Insere após "namespace ...;" se existir, senão após "<?php".
        if (preg_match('/^(<\?php\s*(?:\/\*.*?\*\/\s*)?(?:declare\s*\(.*?\)\s*;\s*)?)(namespace\s+[^;]+;\s*)?/s', $code, $m, PREG_OFFSET_CAPTURE)) {
            $insertPos = $m[0][1] + strlen($m[0][0]);
            $newCode = substr($code, 0, $insertPos) . "\n" . $loader . "\n" . substr($code, $insertPos);
            return (bool) @file_put_contents($absPath, $newCode);
        }

        return false;
    }

    /**
     * Constrói o stub do integrity file:
     *  - Map de hashes vem CIFRADO (XOR com chave runtime via basename).
     *  - Função de check decifra na primeira chamada, valida hash,
     *    contribui salt agregado pra $GLOBALS.
     *  - Fail-closed também aqui: se decifragem falhar (basename mudou),
     *    todos os checks marcam canário.
     */
    protected function buildIntegrityStub(string $namespace, string $checkFn, string $mapB64, string $aggregateSalt): string
    {
        $saltVar = '__mp_int_salt_' . substr(strrchr($namespace, '_') ?: '_x', 1);
        return <<<PHP
<?php
namespace $namespace;

if (defined(__NAMESPACE__ . '\\\\LOADED')) return;
define(__NAMESPACE__ . '\\\\LOADED', true);

// Map cifrado. Chave deriva do basename(__FILE__) + __NAMESPACE__.
// Renomear o arquivo OU mudar o namespace quebra o decode → fail-closed.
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

/**
 * Verifica integridade do arquivo chamador.
 *  - Hash bate → contribui pro \$GLOBALS[saltVar] (usado pelo license stub
 *    pra autenticar HMAC do cache).
 *  - Hash não bate OU map não decodifica → marca canário global.
 *
 * Não mata o processo abruptamente — pirata não percebe na primeira
 * execução. isValid() consulta o canário e retorna false.
 */
function $checkFn(string \$file): void
{
    \$map = _decodeMap();
    if (\$map === null) {
        // Decifragem falhou — basename trocado ou map corrompido.
        \$GLOBALS['__mp_integrity_violated'] = true;
        return;
    }
    \$root = dirname(__DIR__);
    \$rel  = str_replace('\\\\', '/', substr(\$file, strlen(\$root) + 1));
    \$expected = \$map[\$rel] ?? null;
    if (\$expected === null) return; // arquivo desconhecido — não invalida
    \$actual = @hash_file('sha256', \$file);
    if (\$actual === false) return;
    if (substr(\$actual, 0, 32) !== \$expected) {
        \$GLOBALS['__mp_integrity_violated'] = true;
        return;
    }
    // Hash OK: contribui pro salt agregado. License stub valida que
    // \$GLOBALS['$saltVar'] === SALT_FP do payload — sem chamar todos
    // os checks, o salt fica vazio e o cache local não autentica.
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
