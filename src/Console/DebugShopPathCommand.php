<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\Http\UrlGenerator;
use Flarum\Settings\SettingsRepositoryInterface;

/**
 * php flarum marketplace:debug-shop-path
 * Mostra o shop_path configurado e as rotas geradas — ajuda a debugar
 * quando o admin troca a URL da loja e ela não parece estar funcionando.
 */
class DebugShopPathCommand extends AbstractCommand
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected UrlGenerator $url,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:debug-shop-path')
            ->setDescription('Mostra o shop_path configurado e valida geração de URLs.');
    }

    protected function fire(): int
    {
        $raw = (string) $this->settings->get('marketplace.shop_path', '/shop');
        $this->info('Setting no banco: "' . $raw . '"');

        try {
            $url = $this->url->to('forum')->route('marketplace.shop');
            $this->info('URL gerada para "marketplace.shop": ' . $url);
        } catch (\Throwable $e) {
            $this->error('Rota marketplace.shop não existe: ' . $e->getMessage());
        }

        try {
            $url = $this->url->to('forum')->route('marketplace.shop.legacy');
            $this->info('URL gerada para "marketplace.shop.legacy": ' . $url);
        } catch (\Throwable $e) {
            $this->info('Rota marketplace.shop.legacy não registrada (esperado se path == /shop)');
        }

        return 0;
    }
}
