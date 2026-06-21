<?php

namespace Ramon\Marketplace\Service;

use Flarum\Foundation\Paths;
use ZipArchive;

class LicenseObfuscator
{
    public function __construct(protected Paths $paths) {}

    /**
     * Monta um ZIP personalizado cujo `license.php` tem `{{LICENSE_KEY}}`
     * substituído por `$licenseKey` e em seguida é ofuscado. Faz cache em disco.
     *
     * @param string $sourceZip   Caminho absoluto do ZIP original.
     * @param string $licenseKey  Chave a embutir (use `DEMO_…` para preview admin).
     * @param string $cacheKey    Identificador único; inclua mtime para invalidar em republicação.
     * @param string $cacheBucket Subdiretório dentro de `storage/marketplace/`.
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

        $licenseEntry = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (! is_string($name) || $name === '') continue;
            if (str_contains($name, "\0") || str_contains($name, '://')
                || str_contains($name, '..') || str_contains($name, '\\')) {
                continue;
            }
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

    public function obfuscate(string $php): string
    {
        $php  = $this->stripCommentsAndWhitespace($php);
        $body = preg_replace('/^\s*<\?php\s*/i', '', $php, 1) ?? $php;

        $layers = $this->layerCatalog();
        $order  = array_keys($layers);
        shuffle($order);
        $order  = array_slice($order, 0, 3);

        $payload = $body;
        foreach ($order as $name) {
            $payload = $layers[$name]['encode']($payload);
        }

        $xorKey = random_bytes(32);
        $payload = $this->xorString($payload, $xorKey);
        $encodedPayload = base64_encode($payload);

        $keyChunks = array_map('base64_encode', str_split($xorKey, 4));

        $rand = fn(int $n = 6) => '$' . substr(str_shuffle('abcdefghijklmnopqrstuvwxyz'), 0, $n);
        [$kF, $tmp, $i, $out] = [$rand(), $rand(), $rand(), $rand()];

        $decodeChain = '';
        foreach (array_reverse($order) as $name) {
            $decodeChain .= str_replace('__SUBJ__', $tmp, $layers[$name]['decode_php']);
        }

        $noise = [];
        for ($n = 0; $n < 6; $n++) {
            $noise[] = base64_encode(random_bytes(4));
        }
        $allChunks = $keyChunks;
        $insertedAt = [];
        foreach ($noise as $fake) {
            $pos = random_int(0, count($allChunks));
            array_splice($allChunks, $pos, 0, [$fake]);
            $insertedAt[] = $pos;
        }
        $realIndices = $this->resolveRealIndices(count($keyChunks), $insertedAt);

        $allChunksLiteral = implode(',', array_map(fn ($c) => "'$c'", $allChunks));
        $realIndicesLiteral = implode(',', $realIndices);

        $loader =
            "{$kF}=[{$allChunksLiteral}];"
            . "{$kF}=implode('',array_map(function(\$j)use({$kF}){return base64_decode({$kF}[\$j]);},[{$realIndicesLiteral}]));"
            . "{$tmp}=base64_decode('{$encodedPayload}');"
            . "{$out}='';"
            . "for({$i}=0,\$l=strlen({$tmp});{$i}<\$l;{$i}++){"
            .     "{$out}.={$tmp}[{$i}]^{$kF}[{$i}%32];"
            . "}"
            . "{$tmp}={$out};"
            . $decodeChain
            . "@eval({$tmp});";

        return "<?php\n"
            . "/* @mp-l — DO NOT EDIT — pacote per-cliente. Editar invalida. */\n"
            . $loader . "\n";
    }

    protected function resolveRealIndices(int $realCount, array $insertedAt): array
    {
        $real = range(0, $realCount - 1);
        foreach ($insertedAt as $pos) {
            foreach ($real as $k => $idx) {
                if ($idx >= $pos) $real[$k] = $idx + 1;
            }
        }
        return $real;
    }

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

    protected function xorString(string $data, string $key): string
    {
        $out = '';
        $kl = strlen($key);
        for ($i = 0, $l = strlen($data); $i < $l; $i++) {
            $out .= $data[$i] ^ $key[$i % $kl];
        }
        return $out;
    }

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
                    continue;
                }
                if ($id === T_WHITESPACE) {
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
