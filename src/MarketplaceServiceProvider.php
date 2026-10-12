<?php

namespace Ramon\Marketplace;

use Flarum\Foundation\AbstractServiceProvider;
use GuzzleHttp\Client as GuzzleClient;
use GuzzleHttp\ClientInterface as GuzzleClientInterface;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Observer\OrderObserver;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Service\AssetClaimer;
use Ramon\Marketplace\Service\CartManager;
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\CurrencyFormatter;
use Ramon\Marketplace\Service\EnvelopeSecret;
use Ramon\Marketplace\Service\LicenseNotifier;
use Ramon\Marketplace\Service\LicenseObfuscator;
use Ramon\Marketplace\Service\LicenseSigner;
use Ramon\Marketplace\Service\OrderFactory;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Service\CourseAccess;
use Ramon\Marketplace\Service\GitHubOAuth;
use Ramon\Marketplace\Service\MarkdownRenderer;
use Ramon\Marketplace\Service\RichTextRenderer;
use Ramon\Marketplace\Service\VideoCipher;
use Ramon\Marketplace\Service\GitHubTokenStore;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Service\SellerGate;
use Ramon\Marketplace\Service\SellerReviewService;
use Ramon\Marketplace\Service\SellerSettlement;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\StripeConnectService;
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
        $this->container->singleton(\Ramon\Marketplace\Service\Cart\CartScopeResolver::class);
        $this->container->singleton(\Ramon\Marketplace\Service\Cart\CartOwnershipChecker::class);
        $this->container->singleton(\Ramon\Marketplace\Service\Cart\CartTotalsCalculator::class);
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
        $this->container->singleton(EnvelopeSecret::class);
        $this->container->singleton(LicenseSigner::class);
        $this->container->singleton(AssetClaimer::class);
        $this->container->singleton(TicketLinkSigner::class);
        $this->container->singleton(UserProvisioner::class);
        $this->container->singleton(MarketplaceMailer::class);
        $this->container->singleton(ProductOwnership::class);
        $this->container->singleton(SellerGate::class);
        $this->container->singleton(StripeConnectService::class);
        $this->container->singleton(SellerSettlement::class);
        $this->container->singleton(SellerReviewService::class);
        $this->container->singleton(\Ramon\Marketplace\Service\PlanWelcomeService::class);
        $this->container->singleton(\Ramon\Marketplace\Service\PlanAccessService::class);
        $this->container->singleton(\Ramon\Marketplace\Service\SellerDirectory::class);
        $this->container->singleton(\Ramon\Marketplace\Service\ReviewDirectory::class);
        $this->container->singleton(CourseAccess::class);
        $this->container->singleton(MarkdownRenderer::class);
        $this->container->singleton(RichTextRenderer::class);
        $this->container->singleton(VideoCipher::class);
        $this->container->singleton(GitHubTokenStore::class);
        $this->container->singleton(GitHubOAuth::class);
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
        $this->checkSigningKeyHealth();
    }

    /**
     * Alerta o operador, no boot, quando a chave de envelope que protege o
     * par Ed25519 de assinatura de licenças está em modo legado fraco —
     * `marketplace_key` ausente em config.php e impossível de provisionar
     * (config.php não-gravável). Nesse modo a chave de envelope é derivada
     * só da URL pública + base path do fórum, ambas informação pública, e
     * quem ler `marketplace.sig_keypair_b64` da tabela settings consegue
     * recuperar a chave privada e forjar respostas de `/license/check`.
     *
     * Sem isto, o fallback só aparece num warning lazy disparado na primeira
     * verificação de licença — o operador descobre tarde demais. O aviso é
     * throttled por cache (1×/dia) para não poluir o log a cada request.
     */
    protected function checkSigningKeyHealth(): void
    {
        try {
            $status = $this->container->make(LicenseSigner::class)->status();
            if ($status['healthy']) {
                return;
            }

            $cache = $this->container->make(CacheRepository::class);
            if ($cache->get('mp.signer.unhealthy.warned')) {
                return;
            }
            $cache->put('mp.signer.unhealthy.warned', 1, 86400);

            $logger = $this->container->make(LoggerInterface::class);
            if (! $status['aead_available']) {
                $logger->error(
                    '[marketplace] libsodium XChaCha20-Poly1305 (AEAD) indisponível — '
                    .'o par Ed25519 de assinatura de licenças não pode ser cifrado. '
                    .'Habilite ext-sodium com suporte completo a AEAD.'
                );
                return;
            }
            $logger->warning(
                '[marketplace] chave de assinatura de licenças em MODO LEGADO FRACO: '
                .'`marketplace_key` ausente em config.php e o arquivo não é gravável. '
                .'A chave de envelope cai para uma derivação da URL pública do fórum, '
                .'permitindo a um atacante que leia a tabela settings recuperar a chave '
                .'privada Ed25519. Defina `marketplace_key` em config.php com um segredo '
                .'aleatório de alta entropia (ex.: base64 de 32 bytes).'
            );
        } catch (\Throwable $e) {
            $this->logException($e);
        }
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
