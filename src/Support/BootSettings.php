<?php

namespace Ramon\Marketplace\Support;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Snapshot das settings consumidas em tempo de build dos extenders.
 *
 * Resolve as configurações usadas pelo extend.php uma única vez, evitando
 * múltiplos acessos ao container ao longo da cadeia de extenders.
 *
 * Registrado como singleton em {@see \Ramon\Marketplace\MarketplaceServiceProvider}.
 * O extend.php obtém a instância via container (não via helper global).
 */
class BootSettings
{
    private array $cache;

    public function __construct(?SettingsRepositoryInterface $settings = null, ?Config $config = null)
    {
        $this->cache = [
            'shop_path'            => $settings ? (string) $settings->get('marketplace.shop_path', '/shop') : '/shop',
            'refunds_enabled'      => $settings ? (bool)   $settings->get('marketplace.refund_requests_enabled', '1') : true,
            'composer_enabled'     => $settings ? (bool)   $settings->get('marketplace.composer_enabled', '1') : true,
            'plans_enabled'        => $settings ? (bool)   $settings->get('marketplace.plans_enabled', '1') : true,
            'debug'                => $config   ? (bool)   ($config['debug'] ?? false) : false,
        ];
    }

    public function shopPath(): string
    {
        $raw = trim($this->cache['shop_path']);
        if ($raw === '' || $raw === '/') {
            return '/shop';
        }
        if ($raw[0] !== '/') {
            $raw = '/'.$raw;
        }
        $clean = preg_replace('#[^a-z0-9\-/]#', '', strtolower($raw));
        return $clean === '' || $clean === '/' ? '/shop' : rtrim($clean, '/');
    }

    public function refundsEnabled(): bool
    {
        return $this->cache['refunds_enabled'];
    }

    public function composerEnabled(): bool
    {
        return $this->cache['composer_enabled'];
    }

    /**
     * Kill-switch único do sistema de planos. Desligado, a rota /plans nem é
     * registrada (404 nativo do Flarum) e nenhuma assinatura concede acesso.
     */
    public function plansEnabled(): bool
    {
        return $this->cache['plans_enabled'];
    }

    public function debugMode(): bool
    {
        return $this->cache['debug'];
    }
}
