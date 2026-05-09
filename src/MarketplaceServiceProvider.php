<?php

namespace Ramon\Marketplace;

use Flarum\Foundation\AbstractServiceProvider;
use Ramon\Marketplace\Observer\OrderObserver;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\LicenseObfuscator;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\TicketLinkSigner;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\UserProvisioner;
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
        $this->container->singleton(AssetClaimer::class);
        $this->container->singleton(TicketLinkSigner::class);
        $this->container->singleton(UserProvisioner::class);
        $this->container->singleton(MarketplaceMailer::class);
        $this->container->singleton(ProductOwnership::class);
        $this->container->singleton(OrderFactory::class);
    }

    public function boot(): void
    {
        // Observer no Order: dispara claim de assets quando payment_status
        // vira 'paid', em qualquer caminho (webhook, free, admin manual…).
        // Sem isso, "estoque fantasma" — assets ficam disponíveis mesmo
        // após pedido pago se o caminho não chamar claim explicitamente.
        Order::observe($this->container->make(OrderObserver::class));
    }
}
