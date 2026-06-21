<?php

namespace Ramon\Marketplace\Listener;

use Flarum\Frontend\AssetManager;
use Flarum\Settings\Event\Saved;
use Ramon\Marketplace\Service\Tz;

/**
 * Quando o admin altera uma setting que afeta extenders dinâmicos
 * (rota da loja, toggles globais, fuso horário), invalidamos os assets
 * JS compilados — exatamente como `Flarum\Admin\WhenSavingSettings` faz
 * para suas próprias chaves (`maintenance_mode`, `safe_mode_extensions`).
 *
 * Por que isso funciona:
 *
 *   - `extend.php` resolve `BootSettings` do container em cada request,
 *     então a rota PHP (`->route($shopPath, ...)`) já é dinâmica e
 *     dispensa cache:clear para responder.
 *
 *   - A rota JS lê `app.forum.attribute('marketplace_shop_path')`, que
 *     é injetada via `serializeToForum` no payload do bootstrap — também
 *     calculado em cada request.
 *
 *   - O que SOBRA é o bundle JS minificado (`assets/forum-<hash>.js`) e
 *     suas variantes de locale. `AssetManager::flushJs()` apaga os
 *     manifests e força recompilação no próximo request, garantindo que
 *     qualquer translator key nova ou import baked-in apareça.
 *
 * Sem isso, mudanças que alteram conteúdo dos extenders (não só path)
 * só ficavam visíveis após `php flarum cache:clear` — o que o usuário
 * relatou.
 */
class ClearCacheOnShopPathChange
{
    private const WATCHED_KEYS = [
        'marketplace.shop_path',
        'marketplace.refund_requests_enabled',
        'marketplace.composer_enabled',
        'marketplace.timezone',
    ];

    public function __construct(
        protected AssetManager $assets,
        protected Tz $tz,
    ) {
    }

    public function handle(Saved $event): void
    {
        if (! array_intersect_key($event->settings, array_flip(self::WATCHED_KEYS))) {
            return;
        }

        $this->tz->reset();
        $this->assets->flushJs();
    }
}
