<?php

namespace Ramon\Marketplace\Filesystem;

use Flarum\Foundation\Paths;
use Flarum\Http\UrlGenerator;
use League\Flysystem\Visibility;

/**
 * Disco privado da marketplace. Guarda ZIPs digitais, assets do pool e
 * artefatos não-serváveis por URL direta. Root em `<storage>/marketplace/private`;
 * cada entrega passa por controller autenticado que faz stream do arquivo.
 */
class MarketplacePrivateDisk
{
    public function __invoke(Paths $paths, UrlGenerator $url): array
    {
        return [
            'root'       => $paths->storage.'/marketplace/private',
            'visibility' => Visibility::PRIVATE,
        ];
    }
}
