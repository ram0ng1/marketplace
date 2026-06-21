<?php

namespace Ramon\Marketplace\Service\Product;

use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\Product;

/**
 * Decide se um `Product` deve aparecer publicamente conforme as toggles
 * de tipo do marketplace (`physical_enabled`, `digital_enabled`,
 * `pool_enabled`, `composer_enabled`). Não verifica visibilidade privada
 * por ator — esse papel cabe ao `ProductOwnership::canView()`.
 */
class ProductVisibilityResolver
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function isTypeEnabled(Product $product): bool
    {
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        if ($product->type === 'physical' && ! $physicalEnabled) {
            return false;
        }
        if ($product->type === 'digital') {
            $isPool     = (bool) $product->unique_per_buyer;
            $isComposer = ! $isPool && ! empty($product->package_name);
            if ($isPool && ! $poolEnabled) return false;
            if ($isComposer && ! $composerEnabled) return false;
            if (! $isPool && ! $isComposer && ! $digitalEnabled) return false;
        }
        return true;
    }
}
