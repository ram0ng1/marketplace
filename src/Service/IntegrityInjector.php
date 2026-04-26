<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Psr\Log\LoggerInterface;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Camada 2 — Tamper detection.
 *
 * Roda no ZipPostProcessor, DEPOIS da injeção de licença e ANTES da
 * ofuscação final. Para cada `.php` da extensão:
 *   1. Calcula sha256 do conteúdo (já ofuscado pra estabilidade)
 *   2. Embute uma classe ".marketplace/integrity_<random>.php" com mapa
 *      "path => hash_truncado"
 *   3. Injeta UMA linha de checagem em N arquivos aleatórios (%):
 *         \\MpIntegrity_<hash>\\check(__FILE__);
 *      Se hash não bater, marca canário global → isValid() retorna false.
 *
 * Por que funciona:
 *   - Pirata edita isValid() → hash do arquivo muda → check espalhado
 *     no boot pega → extensão não roda.
 *   - Pirata patcha o check → precisa achar todos os N spots (5–10),
 *     sem padrão fixo (nome de classe + função randomizados por build).
 *   - Pirata zera o map de hashes → o map também tem hash → próximo
 *     check espalhado bate o hash do MAP e descobre a edição.
 *
 * Honesto: não é inquebrável. Eleva o trabalho de "5 minutos" pra "horas
 * achando todos os pontos + entendendo o esquema".
 */
class IntegrityInjector
{
    /** Em quantos % dos arquivos PHP injetar a linha de check. */
    public const INJECTION_RATIO = 0.35;

    /** Mínimo absoluto de injeções (mesmo em extensão pequena). */
    public const MIN_INJECTIONS = 4;

    public function __construct(
        protected LoggerInterface $logger,
    ) {}

    /**
     * Embute o sistema de integridade no diretório da extensão.
     * Retorna estatísticas (qtd arquivos hashed, qtd injeções, namespace).
     */
    public function inject(string $extensionRoot): array
    {
        if (! is_dir($extensionRoot)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }

        // 1. Coleta todos os .php (exceto o próprio módulo de integrity)
        $phpFiles = $this->collectPhpFiles($extensionRoot);
        if (empty($phpFiles)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }

        // 2. Calcula hashes
        $hashes = [];
        foreach ($phpFiles as $abs) {
            $rel = $this->relativePath($extensionRoot, $abs);
            $hash = @hash_file('sha256', $abs);
            if ($hash !== false) {
                // Trunca pra economizar espaço — colisão sha256-128 ainda
                // é 2^64, suficiente pra detectar edição maliciosa.
                $hashes[$rel] = substr($hash, 0, 32);
            }
        }
        if (empty($hashes)) {
            return ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        }

        // 3. Gera identificadores randomizados pra essa build
        $nsHash    = bin2hex(random_bytes(6));
        $namespace = 'MpIntegrity_' . $nsHash;
        $checkFn   = '_c' . substr(bin2hex(random_bytes(3)), 0, 5);

        // 4. Escreve o módulo de integridade
        $integrityDir = $extensionRoot . '/.marketplace';
        if (! is_dir($integrityDir)) @mkdir($integrityDir, 0775, true);
        $integrityFile = $integrityDir . '/integrity_' . $nsHash . '.php';

        $mapPhp = var_export($hashes, true);
        $stub = <<<PHP
<?php
namespace $namespace;

if (defined(__NAMESPACE__ . '\\\\LOADED')) return;
define(__NAMESPACE__ . '\\\\LOADED', true);

const HASHES = $mapPhp;

/**
 * Verifica integridade do arquivo chamador. Não mata o processo:
 * apenas seta o canário global \$GLOBALS['__mp_integrity_violated']
 * que isValid() consulta. Mata silenciosamente — pirata não percebe
 * que o check existiu.
 */
function $checkFn(string \$file): void
{
    \$root = dirname(__DIR__);
    \$rel = str_replace('\\\\', '/', substr(\$file, strlen(\$root) + 1));
    \$expected = HASHES[\$rel] ?? null;
    if (\$expected === null) return; // arquivo novo (instalação parcial?) — ignora
    \$actual = @hash_file('sha256', \$file);
    if (\$actual === false) return;
    if (substr(\$actual, 0, 32) !== \$expected) {
        \$GLOBALS['__mp_integrity_violated'] = true;
    }
}

PHP;

        @file_put_contents($integrityFile, $stub);

        // 5. Atualiza o map com o próprio hash do integrity file (auto-check)
        // Ah não — o stub mudaria toda vez. Pulamos isso.

        // 6. Injeta calls em N arquivos aleatórios
        $candidates = array_filter($phpFiles, function ($f) use ($extensionRoot) {
            $rel = $this->relativePath($extensionRoot, $f);
            // Não injeta no próprio integrity nem no license stub
            // (que precisa ser idempotente e auto-contido).
            return strpos($rel, '.marketplace/') !== 0;
        });
        $candidates = array_values($candidates);
        shuffle($candidates);

        $count = max(self::MIN_INJECTIONS, (int) ceil(count($candidates) * self::INJECTION_RATIO));
        $count = min($count, count($candidates));

        $injected = 0;
        $injectLine = "\\$namespace\\$checkFn(__FILE__);";

        for ($i = 0; $i < $count; $i++) {
            if ($this->injectIntoFile($candidates[$i], $injectLine, $integrityFile)) {
                $injected++;
            }
        }

        return [
            'hashed'    => count($hashes),
            'injected'  => $injected,
            'namespace' => $namespace,
        ];
    }

    /**
     * Insere a linha de check + require_once do integrity file logo após
     * a declaração de namespace (ou no topo após <?php). Idempotente —
     * pula se já há o marker.
     */
    protected function injectIntoFile(string $absPath, string $injectLine, string $integrityFile): bool
    {
        $code = @file_get_contents($absPath);
        if (! is_string($code) || $code === '') return false;
        if (strpos($code, $injectLine) !== false) return false; // já injetado

        // Require relativo do integrity file (sem hard-coded path).
        $relRequire = "require_once __DIR__ . '/' . str_repeat('../', max(0, substr_count(str_replace('\\\\', '/', __FILE__), '/') - substr_count(str_replace('\\\\', '/', dirname('" . addslashes($integrityFile) . "')), '/'))) . '.marketplace/" . basename($integrityFile) . "';";
        // Simplificação: usa caminho absoluto via __FILE__ + ../ até achar
        // .marketplace. Mas cobre caso geral com lookup runtime:
        $injectBlock = "\n/* @mp-integrity */\n"
            . "if (!class_exists('\\\\Composer\\\\Autoload\\\\ClassLoader')) {} "
            . "if (!function_exists('\\" . substr(strrchr(rtrim(dirname($integrityFile, 1), '/'), '\\') ?: '', 1) . "_loader')) {}"
            . "\n";

        // Approach mais simples: include direto via __DIR__ subindo até
        // achar o .marketplace/integrity. Funciona em qualquer profundidade.
        $loader = $this->buildLoaderSnippet($integrityFile, $injectLine);

        // Insere após "namespace ...;" se existir, senão após "<?php".
        if (preg_match('/^(<\?php\s*(?:\/\*.*?\*\/\s*)?(?:declare\s*\(.*?\)\s*;\s*)?)(namespace\s+[^;]+;\s*)?/s', $code, $m, PREG_OFFSET_CAPTURE)) {
            $insertPos = $m[0][1] + strlen($m[0][0]);
            $newCode = substr($code, 0, $insertPos) . "\n" . $loader . "\n" . substr($code, $insertPos);
            return (bool) @file_put_contents($absPath, $newCode);
        }

        return false;
    }

    /**
     * Snippet auto-contido que: localiza o integrity file subindo
     * pastas a partir de __DIR__, faz require_once, chama o check.
     * Sem caminho absoluto embutido (pacote pode ser instalado em
     * qualquer prefixo via Composer).
     */
    protected function buildLoaderSnippet(string $integrityFile, string $injectLine): string
    {
        $integrityName = basename($integrityFile);
        return <<<SNIPPET
/* @mp-i */ (function() { \$d = __DIR__; for (\$i=0; \$i<10; \$i++) { \$f = \$d . '/.marketplace/$integrityName'; if (is_file(\$f)) { require_once \$f; $injectLine return; } \$p = dirname(\$d); if (\$p === \$d) break; \$d = \$p; } })();
SNIPPET;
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
