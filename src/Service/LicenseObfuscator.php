<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Paths;
use ZipArchive;

/**
 * Lógica compartilhada de obfuscação per-download do license.php.
 * Usada pelo ComposerDownloadController (clientes) e pelo
 * DownloadVersionController admin (inspeção/audit).
 *
 * Não é criptografia: atacante que leia o loader consegue extrair —
 * mas combinada com domain-lock e revogação remota, ela serve só pra
 * dificultar extração por ferramenta automatizada.
 *
 * Camadas:
 *   1. PHP source minificado (php_strip_whitespace já feito no upload).
 *   2. XOR com chave random (32 bytes, ÚNICA por chamada).
 *   3. Payload em base64.
 *   4. Loader com nomes de variáveis pseudo-aleatórios.
 *   5. Chave XOR fragmentada em 4 pedaços base64.
 */
class LicenseObfuscator
{
    public function __construct(protected Paths $paths) {}

    /**
     * Constrói (ou reaproveita do cache) um ZIP com `license.php`
     * personalizado: substitui `{{LICENSE_KEY}}` por `$licenseKey` e
     * obfusca o arquivo. Retorna o filepath do cached zip ou null
     * em falha.
     *
     * @param string $sourceZip Caminho absoluto do ZIP original.
     * @param string $licenseKey Chave a embutir (use 'DEMO_…' pra inspeção admin).
     * @param string $cacheKey Identificador único pra cache key. Inclua mtime
     *                         do source pra invalidar quando admin re-uploadar.
     * @param string $cacheBucket Subdir em storage/marketplace/ — diferente pra
     *                            ZIP de cliente (`personalized/`) e admin
     *                            (`admin-preview/`) — admin nunca serve o
     *                            cache de cliente e vice-versa.
     */
    public function buildObfuscatedZip(string $sourceZip, string $licenseKey, string $cacheKey, string $cacheBucket = 'personalized'): ?string
    {
        if (! is_file($sourceZip)) return null;

        $cacheDir = $this->paths->storage . '/marketplace/' . $cacheBucket;
        if (! is_dir($cacheDir)) @mkdir($cacheDir, 0775, true);

        $hash = hash('sha256', $cacheKey . '|' . filemtime($sourceZip));
        $cached = $cacheDir . '/' . substr($hash, 0, 32) . '.zip';
        if (is_file($cached)) return $cached;

        if (! @copy($sourceZip, $cached)) return null;

        $zip = new ZipArchive();
        if ($zip->open($cached) !== true) {
            @unlink($cached);
            return null;
        }

        // Procura o license.php em qualquer subdir do ZIP.
        $licenseEntry = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if ($name && str_ends_with($name, '.marketplace/license.php')) {
                $licenseEntry = $name;
                break;
            }
        }

        if ($licenseEntry !== null) {
            $original = $zip->getFromName($licenseEntry);
            if (is_string($original) && $original !== '') {
                $injected   = str_replace('{{LICENSE_KEY}}', addslashes($licenseKey), $original);
                $obfuscated = $this->obfuscate($injected);
                $zip->deleteName($licenseEntry);
                $zip->addFromString($licenseEntry, $obfuscated);
            }
        }

        $zip->close();
        return $cached;
    }

    /**
     * Obfusca o source de um arquivo PHP individualmente — sem tocar em ZIP.
     * Útil pra preview do conteúdo sem precisar empacotar.
     */
    public function obfuscate(string $php): string
    {
        // Remove comentários e whitespace ANTES da obfuscação. Sem isso,
        // os textos dos doc-blocks ("Marketplace License Validator",
        // "INJETADO AUTOMATICAMENTE", etc.) ficam dentro do payload
        // base64+XOR — mesmo que protegidos por XOR, vazam pista da
        // origem se atacante decifrar a chave.
        // O ZipPostProcessor já chama php_strip_whitespace no upload,
        // mas aplicamos de novo aqui como defesa em profundidade
        // (strip também roda na preview admin que pula o pipeline).
        $php = $this->stripCommentsAndWhitespace($php);

        $body = preg_replace('/^\s*<\?php\s*/i', '', $php, 1) ?? $php;

        // Chave XOR aleatória de 32 bytes — diferente a cada chamada.
        $xorKey = random_bytes(32);

        // XOR + base64 do payload completo
        $encoded = base64_encode($this->xorString($body, $xorKey));

        // Fragmenta a chave XOR em 4 pedaços base64-encoded
        $chunks  = str_split($xorKey, 8);
        $keyVars = array_map('base64_encode', $chunks);

        // Mangling: nomes de vars pseudo-aleatórios — per-call mutation.
        $rand = fn() => '$' . substr(str_shuffle('abcdefghijklmnopqrstuvwxyz'), 0, 6);
        [$v1, $v2, $v3, $v4, $v5, $v6, $v7] = [$rand(), $rand(), $rand(), $rand(), $rand(), $rand(), $rand()];

        // Loader: reagrupa chave → decodifica payload → XOR → eval.
        $loader = "{$v1}=base64_decode('{$keyVars[0]}');"
                . "{$v2}=base64_decode('{$keyVars[1]}');"
                . "{$v3}=base64_decode('{$keyVars[2]}');"
                . "{$v4}=base64_decode('{$keyVars[3]}');"
                . "{$v5}={$v1}.{$v2}.{$v3}.{$v4};"
                . "{$v6}=base64_decode('{$encoded}');"
                . "{$v7}='';"
                . "for(\$i=0;\$i<strlen({$v6});\$i++){"
                .     "{$v7}.={$v6}[\$i]^{$v5}[\$i%32];"
                . "}"
                . "eval({$v7});";

        return "<?php\n"
            . "/* @marketplace-license — DO NOT EDIT — chave atrelada ao DOMÍNIO ativado. Mover/extrair invalida. Reinstale o pacote para trocar a chave. */\n"
            . $loader . "\n";
    }

    /** XOR byte-a-byte (chave repete em loop). */
    protected function xorString(string $data, string $key): string
    {
        $out = '';
        $kl = strlen($key);
        for ($i = 0, $l = strlen($data); $i < $l; $i++) {
            $out .= $data[$i] ^ $key[$i % $kl];
        }
        return $out;
    }

    /**
     * Remove TODOS os comentários (T_COMMENT, T_DOC_COMMENT) e colapsa
     * whitespace excedente. Retorna PHP source funcional, igualzinho ao
     * que `php_strip_whitespace()` do PHP faz, mas via tokenizer puro
     * (não precisa do arquivo em disco).
     */
    protected function stripCommentsAndWhitespace(string $php): string
    {
        if (! function_exists('token_get_all')) return $php;

        $tokens = @token_get_all($php);
        if (! is_array($tokens) || count($tokens) === 0) return $php;

        $out = '';
        $prevWasIdent = false;
        foreach ($tokens as $tok) {
            if (is_array($tok)) {
                [$id, $text] = $tok;
                if ($id === T_COMMENT || $id === T_DOC_COMMENT) {
                    // Pula comentários completamente
                    continue;
                }
                if ($id === T_WHITESPACE) {
                    // Whitespace só é necessário entre dois identificadores
                    // (ex: `return $x` — sem espaço vira `return$x` que é
                    // sintaticamente válido mas visualmente confuso).
                    if ($prevWasIdent) {
                        $out .= ' ';
                    }
                    continue;
                }
                $out .= $text;
                $prevWasIdent = preg_match('/[a-zA-Z0-9_$]$/', $text) === 1;
            } else {
                $out .= $tok;
                $prevWasIdent = preg_match('/[a-zA-Z0-9_$]$/', $tok) === 1;
            }
        }

        return $out;
    }
}
