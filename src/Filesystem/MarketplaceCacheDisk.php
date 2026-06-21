<?php

namespace Ramon\Marketplace\Filesystem;

use Flarum\Foundation\Paths;
use League\Flysystem\Visibility;

/**
 * Disco de cache da marketplace. Root em `<storage>/marketplace` — abrange
 * os buckets `personalized/` (ZIPs Composer per-cliente) e `admin-preview/`
 * (preview obfuscado do admin), ambos populados pelo {@see \Ramon\Marketplace\Service\LicenseObfuscator}.
 *
 * O `LicenseObfuscator` ainda precisa de paths nativos para `ZipArchive`
 * operar (§54 — ZipArchive não escreve em streams Flysystem), mas a LEITURA
 * dos ZIPs cacheados pelos controllers passa por este disco via
 * `$disk->readStream($relative)`, eliminando `fopen` cru e centralizando
 * a configuração do diretório de cache num único ponto.
 */
class MarketplaceCacheDisk
{
    public function __invoke(Paths $paths): array
    {
        return [
            'root'       => $paths->storage.'/marketplace',
            'visibility' => Visibility::PRIVATE,
        ];
    }
}
