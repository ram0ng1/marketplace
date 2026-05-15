<?php

namespace Ramon\Marketplace\Service;

use FilesystemIterator;
use Flarum\Foundation\Config;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\IntegrityInjector;
use Ramon\Marketplace\Service\LicenseSigner;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ZipArchive;

/**
 * Pós-processa ZIPs enviados pelo admin antes de servi-los ao cliente:
 *
 *  1. Normaliza separadores de path (Windows \\ -> Unix /)
 *  2. INJETA AUTOMATICAMENTE um validador de licença em
 *     `.marketplace/license.php` + adiciona `require_once` no início do
 *     `extend.php` do pacote. O cliente não precisa escrever NADA de
 *     validação na sua extensão — sobe o ZIP "limpo" no admin e o
 *     marketplace embute a checagem.
 *  3. Substitui o placeholder {{MARKETPLACE_URL}} nos .php (suporte
 *     legacy — extensões com checagem manual).
 *  4. Ofusca PHP via php_strip_whitespace()
 *  5. Re-zip com paths padronizados
 *
 * Para mudar a chave de licença num cliente, ele deve REINSTALAR o
 * pacote via composer (o validador injetado lê a chave de `config.php`
 * ou env var no servidor do cliente — não viaja embutida no ZIP).
 */
class ZipPostProcessor
{
    public const MARKETPLACE_URL_PLACEHOLDER = '{{MARKETPLACE_URL}}';

    /** Diretório (dentro do ZIP) onde o validador injetado mora. */
    public const LICENSE_DIR_IN_ZIP = '.marketplace';

    /** Marker no extend.php para idempotência do require injetado. */
    public const LICENSE_REQUIRE_MARKER = '/* @marketplace-license-injected */';

    public function __construct(
        protected LoggerInterface $logger,
        protected Config $config,
        protected LicenseSigner $signer,
        protected IntegrityInjector $integrity,
    ) {}

    /**
     * @return array{normalized: bool, obfuscated_count: int, total_files: int, license_injected: bool}
     */
    public function process(string $zipPath, bool $obfuscate = true, ?string $packageName = null, bool $isSaas = false): array
    {
        if (! is_file($zipPath)) {
            throw new \RuntimeException('ZIP not found: ' . $zipPath);
        }

        // Storage privado do forum (não /tmp shared) — evita TOCTOU
        // de tenant colocalizado em shared hosting.
        $tmpDir = $this->resolveTmpBase() . '/mp_zip_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0755, true);

        $zip = new ZipArchive();
        // CHECKCONS: roda checagens de consistência mais estritas (cabeçalhos
        // duplicados, EOCD inválido). Em ZIPs maliciosos ajuda a falhar cedo.
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            throw new \RuntimeException('Failed to open ZIP for processing');
        }

        $hasBackslash = $this->validateZipEntries($zip);

        $zip->extractTo($tmpDir);
        $zip->close();

        // Belt-and-braces: após extrair, valida que NENHUM arquivo escapou
        // de $tmpDir (defende contra builds antigos de libzip onde o
        // strip de `..` falha). Qualquer arquivo fora → aborta + cleanup.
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

        if ($hasBackslash) {
            $this->normalizeFilesystemPaths($tmpDir);
        }

        $marketplaceUrl = $this->resolveMarketplaceUrl();

        // Detecta o root real da extensão dentro do tmpDir UMA VEZ. ZIPs
        // gerados via "git archive" / GitHub costumam ter wrapper extra
        // (vendor-pkg-sha/extend.php) — sem detectar, qualquer cleanup
        // baseado em "tmpDir/js/src" não acha o caminho real
        // "tmpDir/vendor-pkg-sha/js/src" e o stripping vira no-op.
        $extensionRoot = $this->detectExtensionRoot($tmpDir);

        // ── Injeção automática do validador de licença ───────────────
        // Coloca o stub em <root>/.marketplace/license.php (com URL e
        // package_name substituídos) E adiciona um require_once no topo
        // do extend.php. Idempotente — se já foi injetado, pula.
        $licenseInjected = $this->injectLicenseValidator($tmpDir, $marketplaceUrl, $packageName, $isSaas);

        // ── Cleanup pré-empacotamento ────────────────────────────────
        // Remove artefatos que dão pista de implementação ou contradizem
        // a natureza proprietária da extensão entregue:
        //   - js/src (TypeScript original): anula a ofuscação do bundle.
        //   - node_modules, .git, tooling: vazam stack/segredos.
        //   - source maps (*.map): reconstroem TS/LESS via DevTools.
        //   - LICENSE/COPYING permissivos (MIT/Apache/etc): contradição
        //     legal num pacote proprietário.
        // Roda no extensionRoot detectado (pega o ZIP com OU sem wrapper).
        $this->stripUnwantedFiles($extensionRoot);
        // Defesa em profundidade: roda também no tmpDir caso o detect
        // tenha caído no fallback (ZIP sem extend.php/composer.json).
        if ($extensionRoot !== $tmpDir) {
            $this->stripUnwantedFiles($tmpDir);
        }

        // ── Camada 2: Integrity Injection ────────────────────────────
        // Roda APÓS o stripping (não queremos hash de arquivos que vão
        // ser deletados) mas ANTES da ofuscação final (pra que o hash
        // bata com o conteúdo final do arquivo no cliente).
        $integrityResult = ['hashed' => 0, 'injected' => 0, 'namespace' => null];
        try {
            $integrityResult = $this->integrity->inject($extensionRoot);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] integrity injection failed: '.$e->getMessage());
        }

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
            'license_injected' => $licenseInjected,
            'integrity'        => $integrityResult,
        ];
    }

    /**
     * Camada 5 — Watermark per-cliente.
     *
     * Embute em arquivos PHP aleatórios (3 spots) um comentário com o
     * fingerprint do cliente que está baixando. Se o ZIP vazar em algum
     * lugar (forum nulled, drive público), o admin grepa pelo padrão
     * `@ext-fp:<hash>` e descobre quem foi.
     *
     * Roda no ComposerDownloadController por download (não no upload),
     * pois cada cliente recebe um ZIP único com SUA assinatura.
     */
    public function applyWatermark(string $zipPath, string $licenseKey, ?int $userId = null): void
    {
        if (! is_file($zipPath)) return;

        // tmpDir dentro de storage/marketplace/.tmp em vez de sys_get_temp_dir().
        // Shared hosting: /tmp pode ser compartilhado com tenants vizinhos;
        // mp_wm_<8bytes> é difícil de adivinhar mas tenants colocalizados
        // com inotify podem race. Storage privado do forum (owned by web user)
        // não tem esse problema.
        $base = $this->resolveTmpBase();
        $tmpDir = $base . '/mp_wm_' . bin2hex(random_bytes(8));
        @mkdir($tmpDir, 0755, true);

        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CHECKCONS) !== true) {
            @rmdir($tmpDir);
            return;
        }
        // Defesa em profundidade: revalida entries mesmo que o input venha
        // de process(). Se refactor futuro alimentar watermark com ZIP
        // não-processado, a guard ainda fecha.
        try {
            $this->validateZipEntries($zip);
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] watermark: entry validation rejected: ' . $e->getMessage());
            @rmdir($tmpDir);
            return;
        }
        $zip->extractTo($tmpDir);
        $zip->close();

        // Post-extract realpath walk — paridade com process(). Qualquer
        // arquivo fora do tmpDir = aborta + cleanup.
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

        $fp = sprintf(
            '@ext-fp:%s-uid%s-%s',
            substr(hash('sha256', $licenseKey), 0, 12),
            $userId !== null ? (string) $userId : 'na',
            date('Ymd-His')
        );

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

        shuffle($phpFiles);
        $count = min(3, count($phpFiles));
        for ($i = 0; $i < $count; $i++) {
            $code = @file_get_contents($phpFiles[$i]);
            if (! is_string($code)) continue;
            // Insere logo após o <?php — comentário discreto, parece bookkeeping.
            $code = preg_replace('/^(<\?php\s*)/', "$1\n/* $fp */\n", $code, 1);
            @file_put_contents($phpFiles[$i], $code);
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

    /**
     * Copia o stub `templates/license-stub.php.tpl` para
     * `<root>/.marketplace/license.php` substituindo placeholders, e
     * insere `require_once __DIR__ . '/.marketplace/license.php';` no
     * topo do `extend.php` se ele existir e ainda não tiver sido
     * processado. Idempotente.
     *
     * Retorna `true` se o stub foi gravado (mesmo se o require não
     * pôde ser injetado por extend.php inexistente).
     */
    protected function injectLicenseValidator(string $rootDir, string $marketplaceUrl, ?string $packageName, bool $isSaas = false): bool
    {
        // Sem package_name (ZIP avulso, snippet, theme): não há
        // extend.php pra injetar require_once nem identificador único
        // pra o /license/check. Pula a injeção mas mantém o resto do
        // pipeline (limpeza de fontes, ofuscação) ativo.
        if (! $packageName) {
            return false;
        }

        $tplPath = __DIR__ . '/templates/license-stub.php.tpl';
        if (! is_file($tplPath)) {
            $this->logger->warning('[marketplace] license-stub template missing, skipping injection');
            return false;
        }

        // Identifica a "raiz" da extensão dentro do tmpDir. ZIPs do GitHub
        // costumam ter um wrapper extra (vendor-pkg-sha/extend.php). Subimos
        // até achar o extend.php OU composer.json — esse é o root real.
        $extensionRoot = $this->detectExtensionRoot($rootDir);

        $licenseDir = $extensionRoot . '/' . self::LICENSE_DIR_IN_ZIP;
        if (! is_dir($licenseDir)) @mkdir($licenseDir, 0775, true);

        $tpl = (string) @file_get_contents($tplPath);
        // {{LICENSE_KEY}} fica como placeholder — substituído pelo
        // ComposerDownloadController em runtime, com a chave do cliente
        // que está baixando.
        // Chave pública Ed25519 (sodium) embutida no stub. Não tem
        // segredo — qualquer um pode ver. Mas só o servidor marketplace
        // tem a chave PRIVADA pra assinar respostas. Stub usa essa chave
        // pra validar assinatura → mata DNS poisoning + fake server.
        $signaturePublicKey = $this->signer->publicKeyBase64();

        $tpl = strtr($tpl, [
            '{{MARKETPLACE_URL}}'         => $marketplaceUrl ?: '',
            '{{PACKAGE_NAME}}'            => $packageName ?: 'unknown/unknown',
            '{{GENERATED_AT}}'            => gmdate('Y-m-d\TH:i:s\Z'),
            '{{NAMESPACE_HASH}}'          => substr(hash('sha256', ($packageName ?? '') . '|' . $marketplaceUrl), 0, 12),
            '{{IS_SAAS}}'                 => $isSaas ? '1' : '0',
            '{{SIGNATURE_PUBLIC_KEY}}'    => $signaturePublicKey,
            // Salt fixo pro HMAC do cache local — diferente por pacote pra
            // que cache de um pacote não seja válido em outro.
            '{{CACHE_HMAC_SALT}}'         => substr(hash('sha256', 'mp.cache|' . ($packageName ?? '') . '|' . $marketplaceUrl), 0, 16),
        ]);

        $licenseFile = $licenseDir . '/license.php';
        @file_put_contents($licenseFile, $tpl);

        // Aqui apenas minifica via php_strip_whitespace (sem obfuscação).
        // A obfuscação completa (base64-eval) acontece no
        // ComposerDownloadController, DEPOIS de injetar a license_key
        // específica do cliente. Manter o placeholder legível aqui é
        // necessário pra o download conseguir substituí-lo.
        $stripped = @php_strip_whitespace($licenseFile);
        if (is_string($stripped) && $stripped !== '') {
            @file_put_contents($licenseFile, $stripped);
        }

        // Estratégia preferida: INJEÇÃO INLINE no extend.php original.
        // Usa o tokenizer do PHP pra achar:
        //   1. O ponto após `<?php` + `namespace` + `use` declarations
        //      onde inserir o `require_once` do validador.
        //   2. O `return` top-level e seu expression — envolvido em
        //      `\MpLicense_<hash>\gate(...)`.
        // Isso preserva todo o código do desenvolvedor (helpers, classes,
        // condicionais, etc.) num único arquivo.
        //
        // Se o tokenizer falhar (estrutura inesperada), cai no fallback
        // "shim" — renomeia o original e cria um wrapper.
        $extendPath = $extensionRoot . '/extend.php';
        if (is_file($extendPath)) {
            $current = (string) @file_get_contents($extendPath);
            // Idempotência via marker — não reprocessar ZIP já injetado.
            if (! str_contains($current, self::LICENSE_REQUIRE_MARKER)) {
                $nsHash = substr(hash('sha256', ($packageName ?? '') . '|' . $marketplaceUrl), 0, 12);
                $injected = $this->tryInjectInline($current, $nsHash);
                if ($injected !== null) {
                    @file_put_contents($extendPath, $injected);
                } else {
                    // Fallback: shim approach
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

    /**
     * Injeta o gate de licença DIRETO no extend.php usando o tokenizer
     * do PHP. Não renomeia, não cria arquivo extra. Garantido funcionar
     * com qualquer estrutura de extend.php desde que ela tenha:
     *   - `<?php` no início
     *   - exatamente 1 `return` top-level (no fim, formato Flarum padrão)
     *
     * Retorna o código modificado, ou `null` se o parser não conseguiu
     * identificar pontos de injeção seguros (caller cai no fallback).
     */
    protected function tryInjectInline(string $code, string $nsHash): ?string
    {
        if (! function_exists('token_get_all')) return null;

        $tokens = @token_get_all($code, TOKEN_PARSE);
        if (! is_array($tokens) || count($tokens) < 3) return null;

        // Calcula posição em bytes de cada token no código original.
        $offsets = [];
        $byteOffset = 0;
        foreach ($tokens as $i => $tok) {
            $offsets[$i] = $byteOffset;
            $text = is_array($tok) ? $tok[1] : $tok;
            $byteOffset += strlen($text);
        }
        $totalBytes = $byteOffset;
        $count = count($tokens);

        // Walk tokens rastreando depth de chaves `{}`. Procuramos:
        //   - openTagEndIdx: posição do token logo após o último `<?php` ou
        //     `T_NAMESPACE`/`T_USE` declaration top-level (depth=0).
        //     É onde o require_once vai ser inserido.
        //   - returnIdx: índice do T_RETURN top-level que retorna a array.
        //   - semiIdx: índice do `;` que fecha esse return.
        $depth = 0;
        $openTagEndIdx = null;
        $lastTopLevelStmtEndIdx = null;  // último ';' top-level antes do return
        $returnIdx = null;
        $semiIdx = null;
        $insideNsOrUse = false;

        for ($i = 0; $i < $count; $i++) {
            $tok = $tokens[$i];

            if (is_string($tok)) {
                if ($tok === '{') {
                    // Pode ser body de função/classe — sobe depth
                    $depth++;
                } elseif ($tok === '}') {
                    $depth--;
                } elseif ($tok === ';' && $depth === 0) {
                    if ($insideNsOrUse) {
                        $lastTopLevelStmtEndIdx = $i;
                        $insideNsOrUse = false;
                    }
                    if ($returnIdx !== null) {
                        $semiIdx = $i;
                        break; // achou o return + ';' — sai
                    }
                }
                continue;
            }

            // [type, text, line]
            $tid = $tok[0];

            if ($tid === T_OPEN_TAG && $openTagEndIdx === null) {
                $openTagEndIdx = $i; // o próprio token é o `<?php`; require entra DEPOIS dele
                continue;
            }

            if ($depth === 0) {
                if ($tid === T_NAMESPACE || $tid === T_USE) {
                    $insideNsOrUse = true;
                    continue;
                }
                if ($tid === T_RETURN && $returnIdx === null) {
                    $returnIdx = $i;
                }
            }
        }

        if ($returnIdx === null || $semiIdx === null || $openTagEndIdx === null) {
            return null;
        }
        if ($returnIdx >= $semiIdx) return null;

        // Posição (em bytes) onde inserir o require_once: logo após o
        // último `;` de namespace/use, OU logo após `<?php` se não houver.
        $injectAfterIdx = $lastTopLevelStmtEndIdx ?? $openTagEndIdx;
        $injectAfterEndByte = $offsets[$injectAfterIdx] + strlen(
            is_array($tokens[$injectAfterIdx]) ? $tokens[$injectAfterIdx][1] : $tokens[$injectAfterIdx]
        );

        // Posição da expressão do return (skip whitespace após T_RETURN)
        $exprStartIdx = $returnIdx + 1;
        while ($exprStartIdx < $semiIdx
               && is_array($tokens[$exprStartIdx])
               && in_array($tokens[$exprStartIdx][0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) {
            $exprStartIdx++;
        }
        $exprStartByte = $offsets[$exprStartIdx];
        $semiByte      = $offsets[$semiIdx];
        $exprText      = substr($code, $exprStartByte, $semiByte - $exprStartByte);

        // Sanity: deve começar por `[` (Flarum return [...] pattern). Se for
        // qualquer outra coisa (return $foo;, return func(...);), envolvemos
        // mesmo assim — gate() aceita qualquer array.
        $wrapped = '\\MpLicense_' . $nsHash . '\\gate(' . $exprText . ')';

        $injection = "\n" . self::LICENSE_REQUIRE_MARKER
                   . "\nrequire_once __DIR__ . '/" . self::LICENSE_DIR_IN_ZIP . "/license.php';\n";

        // Monta novo código em duas etapas (cuidado com a ordem das offsets!).
        // Fazemos a substituição da expressão PRIMEIRO (no fim do arquivo),
        // depois a inserção do require_once (no início) — assim os offsets
        // calculados na primeira não invalidam a segunda.
        $newCode = substr($code, 0, $exprStartByte)
                 . $wrapped
                 . substr($code, $semiByte);

        // Recalcula a posição de injeção em $newCode caso o injectAfterIdx
        // estivesse antes da expressão (que é o caso normal). Como inserimos
        // ANTES da modificação do return, o byte offset não muda — está
        // antes de onde o return foi modificado.
        if ($injectAfterEndByte > $exprStartByte) {
            // Caso patológico — namespace/use depois do return? rejeita.
            return null;
        }
        $newCode = substr($newCode, 0, $injectAfterEndByte)
                 . $injection
                 . substr($newCode, $injectAfterEndByte);

        // Validação final: parseia o resultado pra garantir que não quebrou.
        $check = @token_get_all($newCode, TOKEN_PARSE);
        if (! is_array($check) || count($check) < 3) return null;

        return $newCode;
    }

    /**
     * Detecta a raiz real da extensão dentro do diretório extraído.
     * Retorna o subdir que contém extend.php OU composer.json. Se nada
     * for encontrado, retorna o próprio rootDir.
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

    /**
     * Resolve o diretório base dos tmpDirs. Prioriza storage privado do
     * forum (owned by web user, fora de qualquer shared /tmp), com
     * fallback pra sys_get_temp_dir se Paths não estiver disponível.
     */
    protected function resolveTmpBase(): string
    {
        try {
            $paths = resolve(\Flarum\Foundation\Paths::class);
            $base  = $paths->storage . '/marketplace/.tmp';
            if (! is_dir($base)) @mkdir($base, 0700, true);
            if (is_dir($base) && is_writable($base)) return $base;
        } catch (\Throwable) {
            // Fallback abaixo.
        }
        return sys_get_temp_dir();
    }

    /**
     * Valida entries do ZIP antes do extractTo: bloqueia zip-bomb, zip-slip,
     * stream wrappers (phar://, php://filter), null bytes e nomes
     * absolute-path. Retorna `true` se houver alguma entry com `\\` (caller
     * pode rodar normalização de path).
     *
     * Aplicado tanto em `process()` (upload-time) quanto em `applyWatermark()`
     * (download-time) — apesar do input do watermark vir do próprio
     * `process()`, defesa em profundidade fecha qualquer refactor futuro
     * que alimente um ZIP não-processado.
     *
     * @return bool true se há entries com `\\` (necessita normalização downstream)
     * @throws \RuntimeException em qualquer violação de segurança.
     */
    protected function validateZipEntries(ZipArchive $zip): bool
    {
        $entryLimit   = 50  * 1024 * 1024;   // 50 MiB por arquivo
        $totalLimit   = 300 * 1024 * 1024;   // 300 MiB total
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

    /**
     * Remove arquivos que não devem viajar pra o cliente:
     *   - *.map (sourcemaps webpack — expõem TS/LESS originais)
     *   - LICENSE/LICENCE/COPYING/MIT-LICENSE (permissivos abertos
     *     que contradizem a natureza proprietária do pacote entregue)
     *
     * Roda DEPOIS da injeção da licença mas ANTES da minificação +
     * recompactação, então o ZIP final já vai sem esses arquivos.
     */
    protected function stripUnwantedFiles(string $dir): void
    {
        // ── 1. Diretórios "dev" inteiros — fontes, tooling, CI, testes.
        // Removemos PRIMEIRO os diretórios pra acelerar a iteração de
        // arquivos e evitar caminhar em árvore que vai sumir. Os matches
        // são de path RELATIVO ao root do extracted, com '/' no fim pra
        // não pegar arquivos homônimos (ex: 'src' raiz do PHP backend
        // NUNCA é removido).
        $dirsToStrip = [
            // Source TypeScript do bundle — anula ofuscação se for junto.
            'js/src',
            // Dependências e tooling do build do bundle JS.
            'js/node_modules',
            // package.json/lock, tsconfig, webpack — só pra build.
            // (arquivos individuais tratados abaixo)
            // Build artifacts maps (alternativo ao varrer .map; cobre o diretório inteiro).
            // Outros diretórios típicos de dev/CI:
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

        // ── 2. Arquivos individuais — tooling e configs de desenvolvimento
        // que vazam estrutura interna ou stack do desenvolvedor.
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

        // ── 3. Walk: source maps e LICENSEs permissivos em qualquer
        // profundidade. Source maps anulam o trabalho de ofuscação
        // (DevTools reconstrói o source original). LICENSEs permissivos
        // (MIT/Apache/etc) contradizem o caráter proprietário do pacote
        // entregue ao cliente.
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
