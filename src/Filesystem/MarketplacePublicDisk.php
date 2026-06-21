<?php

namespace Ramon\Marketplace\Filesystem;

use Flarum\Foundation\Paths;
use Flarum\Http\UrlGenerator;
use League\Flysystem\Visibility;

/**
 * Disco público da marketplace. Serve imagens de produtos, screenshots, badges
 * de bundles e capturas das instruções de ativação. Root em
 * `<public>/assets/marketplace`; URLs absolutas via `forum.path('assets/...')`.
 */
class MarketplacePublicDisk
{
    public function __invoke(Paths $paths, UrlGenerator $url): array
    {
        return [
            'root'       => $paths->public.'/assets/marketplace',
            'url'        => $url->to('forum')->path('assets/marketplace'),
            'visibility' => Visibility::PUBLIC,
        ];
    }
}
