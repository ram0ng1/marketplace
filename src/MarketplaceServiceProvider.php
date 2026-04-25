<?php

namespace Ramon\Marketplace;

use Flarum\Foundation\AbstractServiceProvider;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\LicenseObfuscator;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\ZipPostProcessor;

class MarketplaceServiceProvider extends AbstractServiceProvider
{
    public function register(): void
    {
        $this->container->singleton(CartManager::class);
        $this->container->singleton(CurrencyFormatter::class);
        $this->container->singleton(StripeCheckout::class);
        $this->container->singleton(PackageRegistry::class);
        $this->container->singleton(ZipPostProcessor::class);
        $this->container->singleton(LicenseNotifier::class);
        $this->container->singleton(LicenseObfuscator::class);
        $this->container->singleton(LicenseSigner::class);
    }
}
