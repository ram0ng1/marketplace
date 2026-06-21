<?php

namespace Ramon\Marketplace\Service\Zip;

use Flarum\Foundation\Paths;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\LicenseSigner;

/**
 * Injeta o stub de validação de licença na árvore extraída de uma extensão.
 *
 * Estratégia em duas camadas:
 *   1. Gera `.marketplace/license.php` (stub principal com chave pública
 *      Ed25519, salt HMAC do cache, etc).
 *   2. Tenta injeção inline no `extend.php` via manipulação de tokens AST:
 *      `return [ext1, ext2, ...]` vira `return \MpLicense_<hash>\gate([...])`.
 *      Se a estrutura do `extend.php` não permite (return ausente, AST
 *      inesperado), cai num shim que renomeia o original e injeta um wrapper.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 */
class LicenseStubInjector
{
    use ZipFsHelper;

    public const LICENSE_DIR_IN_ZIP = '.marketplace';

    public const LICENSE_REQUIRE_MARKER = '/* @marketplace-license-injected */';

    public function __construct(
        protected LoggerInterface $logger,
        protected LicenseSigner $signer,
        protected Paths $paths,
    ) {}

    /**
     * Injeta o stub no `$rootDir`. Devolve true quando a injeção foi feita,
     * false quando `$packageName` está vazio (rota explícita de skip) ou o
     * template está ausente.
     */
    public function inject(string $rootDir, string $marketplaceUrl, ?string $packageName, bool $isSaas = false): bool
    {
        if (! $packageName) return false;

        $tplPath = __DIR__ . '/../templates/license-stub.php.tpl';
        if (! is_file($tplPath)) {
            $this->logger->warning('[marketplace] license-stub template missing, skipping injection');
            return false;
        }

        $extensionRoot = $this->detectExtensionRoot($rootDir);
        $this->writeLicenseStub($extensionRoot, $tplPath, $marketplaceUrl, $packageName, $isSaas);
        $this->wireExtendPhp($extensionRoot, $marketplaceUrl, $packageName);

        return true;
    }

    /**
     * Grava o `.marketplace/license.php` com todos os placeholders preenchidos
     * (URL do marketplace, nome do pacote, public key Ed25519, salts HMAC).
     */
    protected function writeLicenseStub(
        string $extensionRoot,
        string $tplPath,
        string $marketplaceUrl,
        string $packageName,
        bool $isSaas
    ): void {
        $licenseDir = $extensionRoot . '/' . self::LICENSE_DIR_IN_ZIP;
        if (! is_dir($licenseDir)) @mkdir($licenseDir, 0775, true);

        $tpl = (string) @file_get_contents($tplPath);
        $signaturePublicKey = $this->signer->publicKeyBase64();

        $tpl = strtr($tpl, [
            '{{MARKETPLACE_URL}}'         => $marketplaceUrl ?: '',
            '{{PACKAGE_NAME}}'            => $packageName ?: 'unknown/unknown',
            '{{GENERATED_AT}}'            => gmdate('Y-m-d\TH:i:s\Z'),
            '{{NAMESPACE_HASH}}'          => substr(hash('sha256', $packageName . '|' . $marketplaceUrl), 0, 12),
            '{{IS_SAAS}}'                 => $isSaas ? '1' : '0',
            '{{SIGNATURE_PUBLIC_KEY}}'    => $signaturePublicKey,
            '{{CACHE_HMAC_SALT}}'         => substr(hash('sha256', 'mp.cache|' . $packageName . '|' . $marketplaceUrl), 0, 16),
        ]);

        $licenseFile = $licenseDir . '/license.php';
        @file_put_contents($licenseFile, $tpl);

        $stripped = @php_strip_whitespace($licenseFile);
        if (is_string($stripped) && $stripped !== '') {
            @file_put_contents($licenseFile, $stripped);
        }
    }

    /**
     * Tenta injeção inline no `extend.php`. Se falhar, faz fallback shim:
     * renomeia `extend.php` para `extend.original.php` e cria um shim que
     * carrega o license-stub antes de delegar ao manifest original.
     */
    protected function wireExtendPhp(string $extensionRoot, string $marketplaceUrl, string $packageName): void
    {
        $extendPath = $extensionRoot . '/extend.php';
        if (! is_file($extendPath)) return;

        $current = (string) @file_get_contents($extendPath);
        if (str_contains($current, self::LICENSE_REQUIRE_MARKER)) return;

        $nsHash = substr(hash('sha256', $packageName . '|' . $marketplaceUrl), 0, 12);
        $injected = $this->tryInjectInline($current, $nsHash);

        if ($injected !== null) {
            @file_put_contents($extendPath, $injected);
            return;
        }

        $this->logger->info('[marketplace] inline injection skipped, falling back to shim for ' . $packageName);
        $this->fallbackShim($extensionRoot, $extendPath, $nsHash);
    }

    protected function fallbackShim(string $extensionRoot, string $extendPath, string $nsHash): void
    {
        $originalPath = $extensionRoot . '/extend.original.php';
        @rename($extendPath, $originalPath);
        $shim = "<?php\n"
            . self::LICENSE_REQUIRE_MARKER . "\n"
            . "require_once __DIR__ . '/" . self::LICENSE_DIR_IN_ZIP . "/license.php';\n"
            . "\$mp_extenders = require __DIR__ . '/extend.original.php';\n"
            . "return \\MpLicense_" . $nsHash . "\\gate(is_array(\$mp_extenders) ? \$mp_extenders : []);\n";
        @file_put_contents($extendPath, $shim);
    }

    /**
     * Tenta injeção inline via manipulação de tokens. Devolve o código
     * modificado ou null quando a estrutura esperada não foi encontrada
     * (caller deve usar shim fallback).
     */
    public function tryInjectInline(string $code, string $nsHash): ?string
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
    public function findInjectionPoints(array $tokens, string $code): ?array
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
}
