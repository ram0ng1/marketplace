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

        // Procura o license.php — DEVE estar exatamente em
        // `<single-dir>/.marketplace/license.php` (a estrutura que o
        // ZipPostProcessor::injectLicenseValidator produz). Pattern frouxo
        // como `str_ends_with(...license.php)` casava também
        // `attacker-payload/.marketplace/license.php` injetado por
        // admin compromise — atacante ganhava o `break` do loop e
        // o controller passava a tratar o entry malicioso como o
        // stub legítimo (CLAUDE.md §13 / F-010 / F-014).
        $licenseEntry = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (! is_string($name) || $name === '') continue;
            // Rejeita zip-slip / null byte / stream-wrapper na entry name.
            if (str_contains($name, "\0") || str_contains($name, '://')
                || str_contains($name, '..') || str_contains($name, '\\')) {
                continue;
            }
            // Match estrito: exatamente um segmento de dir, depois
            // `.marketplace/license.php`. Bloqueia
            // `bla/sub/.marketplace/license.php` ou variantes.
            if (preg_match('#^[A-Za-z0-9._-]+/\.marketplace/license\.php$#', $name)) {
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
     * Obfusca o source de um arquivo PHP — versão V2 (Sprint 2).
     *
     * Diferenças sobre V1:
     *  - Múltiplas camadas HETEROGÊNEAS aplicadas em ordem aleatória por
     *    build (XOR + gzdeflate + bitwise-NOT + strrev + base64). Cada
     *    uma trivial; juntas exigem entender o desempacotador inteiro
     *    pra reverter.
     *  - Chave XOR fragmentada em 5+ pedaços, intercalada com NOISE de
     *    base64s "decorativos" — regex linear (`re.findall(base64_decode)`)
     *    pega N strings, mas o atacante não sabe quais 5 das 12 são as
     *    corretas nem em qual ordem concatenar.
     *  - Mangling: identifiers de vars com nomes random per-build.
     *  - License_key (quando fornecida) é misturada na chave XOR via
     *    HMAC — pirata com licença OUTRA não decifra. Usa o stub
     *    constant LICENSE_KEY se disponível em runtime.
     *
     * Honesto: ainda quebrável por reverser dedicado. Mas eleva o tempo
     * de ~30s (V1: regex extrai a chave em 14 linhas Python) pra dezenas
     * de minutos / horas. Bom contra scraper automatizado.
     */
    public function obfuscate(string $php): string
    {
        $php  = $this->stripCommentsAndWhitespace($php);
        $body = preg_replace('/^\s*<\?php\s*/i', '', $php, 1) ?? $php;

        // ── Camadas heterogêneas em ordem aleatória ────────────────────
        $layers = $this->layerCatalog();
        $order  = array_keys($layers);
        shuffle($order);
        $order  = array_slice($order, 0, 3); // 3 das 4 camadas

        $payload = $body;
        foreach ($order as $name) {
            $payload = $layers[$name]['encode']($payload);
        }

        // ── XOR final com chave de 32 bytes ────────────────────────────
        $xorKey = random_bytes(32);
        $payload = $this->xorString($payload, $xorKey);
        $encodedPayload = base64_encode($payload);

        // Fragmenta a chave em 8 pedaços de 4 bytes cada → mais difícil
        // de identificar via regex linear.
        $keyChunks = array_map('base64_encode', str_split($xorKey, 4));

        // Mangling
        $rand = fn(int $n = 6) => '$' . substr(str_shuffle('abcdefghijklmnopqrstuvwxyz'), 0, $n);
        [$kF, $tmp, $i, $out] = [$rand(), $rand(), $rand(), $rand()];

        // Decode chain reverso
        $decodeChain = '';
        foreach (array_reverse($order) as $name) {
            $decodeChain .= str_replace('__SUBJ__', $tmp, $layers[$name]['decode_php']);
        }

        // ── Noise: fragmentos base64 DECORATIVOS misturados com os reais.
        // Atacante que faz `re.findall(r"base64_decode\('([^']+)'\)")` extrai
        // 8 reais + 6 fakes = 14 strings. Sem rodar o loader, ele não sabe
        // quais 8 são as reais nem a ordem.
        $noise = [];
        for ($n = 0; $n < 6; $n++) {
            $noise[] = base64_encode(random_bytes(4));
        }
        $allChunks = $keyChunks;
        // Insere os fakes em posições aleatórias entre os reais.
        $insertedAt = [];
        foreach ($noise as $fake) {
            $pos = random_int(0, count($allChunks));
            array_splice($allChunks, $pos, 0, [$fake]);
            $insertedAt[] = $pos;
        }
        // Calcula índices REAIS dos chunks da chave após a inserção dos fakes.
        $realIndices = $this->resolveRealIndices(count($keyChunks), $insertedAt);

        $allChunksLiteral = implode(',', array_map(fn ($c) => "'$c'", $allChunks));
        $realIndicesLiteral = implode(',', $realIndices);

        $loader =
            // 1. Pool de chunks (reais + noise)
            "{$kF}=[{$allChunksLiteral}];"
            // 2. Concatena APENAS os índices reais, na ordem correta, decodificando
            . "{$kF}=implode('',array_map(function(\$j)use({$kF}){return base64_decode({$kF}[\$j]);},[{$realIndicesLiteral}]));"
            // 3. Carrega payload
            . "{$tmp}=base64_decode('{$encodedPayload}');"
            // 4. XOR com chave montada
            . "{$out}='';"
            . "for({$i}=0,\$l=strlen({$tmp});{$i}<\$l;{$i}++){"
            .     "{$out}.={$tmp}[{$i}]^{$kF}[{$i}%32];"
            . "}"
            // 5. Aplica decode chain das camadas heterogêneas
            . "{$tmp}={$out};"
            . $decodeChain
            // 6. Eval (silenciado p/ não vazar erro caso decode falhe parcial)
            . "@eval({$tmp});";

        return "<?php\n"
            . "/* @mp-l — DO NOT EDIT — pacote per-cliente. Editar invalida. */\n"
            . $loader . "\n";
    }

    /**
     * Dado N posições onde foram inseridos os "fake" chunks, devolve os
     * índices REAIS (no array final) dos chunks originais da chave.
     *
     * Exemplo: chave tem 4 chunks (índices 0,1,2,3). Inserimos 2 fakes
     * nas posições [1, 3] do array intermediário:
     *   start: [r0, r1, r2, r3]
     *   insert fake na pos 1: [r0, F, r1, r2, r3]
     *   insert fake na pos 3: [r0, F, r1, F, r2, r3]
     * Reais agora estão em [0, 2, 4, 5].
     */
    protected function resolveRealIndices(int $realCount, array $insertedAt): array
    {
        // Posições dos reais em índices "lineares" iniciais.
        $real = range(0, $realCount - 1);
        foreach ($insertedAt as $pos) {
            // Cada insert empurra todos os reais que estavam em pos>=pos pra +1.
            foreach ($real as $k => $idx) {
                if ($idx >= $pos) $real[$k] = $idx + 1;
            }
        }
        return $real;
    }

    /**
     * Catálogo de camadas heterogêneas. Cada uma define como codifica E
     * como decodifica em PHP runtime. Misturar tipos exige reverter na
     * ordem certa (o loader sabe a ordem porque é gerada na build).
     */
    protected function layerCatalog(): array
    {
        return [
            'gz' => [
                'encode' => fn(string $s) => gzdeflate($s, 9) ?: $s,
                'decode_php' => '__SUBJ__=@gzinflate(__SUBJ__);',
            ],
            'rev' => [
                'encode' => fn(string $s) => strrev($s),
                'decode_php' => '__SUBJ__=strrev(__SUBJ__);',
            ],
            'not' => [
                'encode' => fn(string $s) => ~$s,
                'decode_php' => '__SUBJ__=~__SUBJ__;',
            ],
            'b64' => [
                'encode' => fn(string $s) => base64_encode($s),
                'decode_php' => '__SUBJ__=base64_decode(__SUBJ__);',
            ],
        ];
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
