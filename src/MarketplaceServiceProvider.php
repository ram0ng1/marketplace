<?php

namespace Ramon\Marketplace;

use Flarum\Foundation\AbstractServiceProvider;
use GuzzleHttp\Client as GuzzleClient;
use GuzzleHttp\ClientInterface as GuzzleClientInterface;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Observer\OrderObserver;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\LicenseObfuscator;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\TicketLinkSigner;
use Ramon\Marketplace\Service\Tz;
use Ramon\Marketplace\Service\MarketplaceMailer;
use Ramon\Marketplace\Service\UserProvisioner;
use Ramon\Marketplace\Service\Zip\LicenseStubInjector;
use Ramon\Marketplace\Service\Zip\ZipExtractor;
use Ramon\Marketplace\Service\Zip\ZipRepacker;
use Ramon\Marketplace\Service\Zip\ZipWatermarker;
use Ramon\Marketplace\Service\ZipPostProcessor;
use Ramon\Marketplace\Support\BootSettings;

class MarketplaceServiceProvider extends AbstractServiceProvider
{
    public function register(): void
    {
        $this->container->singleton(CartManager::class);
        $this->container->singleton(CurrencyFormatter::class);
        $this->container->singleton(StripeCheckout::class);
        $this->container->singleton(PackageRegistry::class);
        $this->container->singleton(ZipPostProcessor::class);
        $this->container->singleton(ZipExtractor::class);
        $this->container->singleton(ZipRepacker::class);
        $this->container->singleton(LicenseStubInjector::class);
        $this->container->singleton(ZipWatermarker::class);
        $this->container->singleton(LicenseNotifier::class);
        $this->container->singleton(LicenseObfuscator::class);
        $this->container->singleton(LicenseSigner::class);
        $this->container->singleton(AssetClaimer::class);
        $this->container->singleton(TicketLinkSigner::class);
        $this->container->singleton(UserProvisioner::class);
        $this->container->singleton(MarketplaceMailer::class);
        $this->container->singleton(ProductOwnership::class);
        $this->container->singleton(OrderFactory::class);
        $this->container->singleton(Tz::class);
        $this->container->singleton(ClientIp::class);
        $this->container->singleton(BootSettings::class);

        $this->registerGuzzleClient();
    }

    /**
     * Guzzle não vem bindado pelo Flarum core; registramos `ClientInterface`
     * como singleton para que `LicenseNotifier` (e qualquer outro consumidor)
     * injete via DI em vez de `new Client()` inline, seguindo a convenção
     * do framework.
     */
    protected function registerGuzzleClient(): void
    {
        if (! $this->container->bound(GuzzleClientInterface::class)) {
            $this->container->singleton(GuzzleClientInterface::class, fn () => new GuzzleClient());
        }
    }

    public function boot(): void
    {
        Order::observe($this->container->make(OrderObserver::class));
        $this->seedDiskGuards();
    }

    /**
     * Garante que o disco privado tenha `.htaccess`/`web.config` negando
     * acesso HTTP direto e que o disco público tenha `index.html` vazio,
     * bloqueando listagem de diretório quando AllowOverride estiver ativo.
     * Idempotente: pula gravação se os arquivos já existirem.
     */
    protected function seedDiskGuards(): void
    {
        try {
            $factory = $this->container->make(FilesystemFactory::class);
        } catch (\Throwable $e) {
            $this->logException($e);
            return;
        }

        try {
            $private = $factory->disk('marketplace-private');
            if (! $private->exists('.htaccess')) {
                $private->put('.htaccess', "Require all denied\nDeny from all\n");
            }
            if (! $private->exists('web.config')) {
                $private->put('web.config', '<?xml version="1.0" encoding="UTF-8"?>'."\n"
                    .'<configuration><system.webServer><authorization>'
                    .'<deny users="*"/></authorization></system.webServer></configuration>'."\n");
            }
        } catch (\Throwable $e) {
            $this->logException($e);
        }

        try {
            $public = $factory->disk('marketplace-public');
            if (! $public->exists('index.html')) {
                $public->put('index.html', '');
            }
        } catch (\Throwable $e) {
            $this->logException($e);
        }
    }

    protected function logException(\Throwable $e): void
    {
        try {
            $logger = $this->container->make(LoggerInterface::class);
            $logger->warning('[marketplace] seedDiskGuards failed: '.$e->getMessage());
        } catch (\Throwable) {
        }
    }
}
