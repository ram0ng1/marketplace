<?php

namespace Ramon\Marketplace\Service\Composer;

use Psr\Log\LoggerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\PackageToken;
use Ramon\Marketplace\Service\LicenseObfuscator;
use Ramon\Marketplace\Service\ZipPostProcessor;
use Ramon\Marketplace\Subscription;

/**
 * Aplica obfuscation + watermark ao ZIP quando há uma licença válida
 * associada ao `OrderItem` (assinatura ativa ou item one-shot). Falhas
 * de watermark são silenciosas: o ZIP obfuscado continua sendo servido.
 */
class ComposerPersonalizer
{
    public function __construct(
        protected LicenseObfuscator $obfuscator,
        protected ZipPostProcessor $zipProcessor,
        protected LoggerInterface $logger,
    ) {}

    public function personalize(string $filePath, OrderItem $item, PackageToken $token): string
    {
        $licenseKey = $this->resolveLicenseKey($item);
        if (! $licenseKey) {
            return $filePath;
        }

        $personalized = $this->obfuscator->buildObfuscatedZip(
            $filePath,
            $licenseKey,
            cacheKey: $item->id . '|' . hash('sha256', $licenseKey),
            cacheBucket: 'personalized',
        );
        if (! $personalized || ! is_file($personalized)) {
            return $filePath;
        }

        try {
            $stableSeed = $item->order?->delivered_at?->getTimestamp()
                ?? $item->order?->paid_at?->getTimestamp()
                ?? $item->order?->created_at?->getTimestamp();
            $this->zipProcessor->applyWatermark(
                $personalized,
                $licenseKey,
                $token->user_id,
                $stableSeed,
            );
        } catch (\Throwable $e) {
            $this->logger->warning('[marketplace] watermark failed: '.$e->getMessage(), [
                'order_item_id' => $item->id,
            ]);
        }

        return $personalized;
    }

    protected function resolveLicenseKey(OrderItem $item): ?string
    {
        if ($item->product?->isSubscription()) {
            $sub = Subscription::where('user_id', $item->order->user_id)
                ->where('product_id', $item->product_id)
                ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
                ->whereNull('license_revoked_at')
                ->first();
            return $sub?->license_key;
        }
        return $item->license_key;
    }
}
