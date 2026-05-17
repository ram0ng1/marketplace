<?php

namespace Ramon\Marketplace\Job;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Service\ZipPostProcessor;

class ProcessUploadedZipJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;
    public int $timeout = 600;

    public function __construct(
        public int $digitalProductId,
        public string $zipPath,
        public bool $stripAndObfuscate,
        public ?string $packageName,
        public bool $isSaas,
    ) {}

    public function handle(ZipPostProcessor $processor, LoggerInterface $logger): void
    {
        $digital = DigitalProduct::find($this->digitalProductId);
        if (! $digital) return;

        $digital->processing_status = 'processing';
        $digital->processing_error  = null;
        $digital->save();

        try {
            $processor->process($this->zipPath, $this->stripAndObfuscate, $this->packageName, $this->isSaas);
            $digital->processing_status = 'ready';
            $digital->processing_error  = null;
            $digital->save();
        } catch (\Throwable $e) {
            $digital->processing_status = 'failed';
            $digital->processing_error  = mb_substr($e->getMessage(), 0, 1000);
            $digital->save();
            $logger->warning('[marketplace] zip post-process failed: ' . $e->getMessage(), [
                'digital_product_id' => $this->digitalProductId,
            ]);
        }
    }
}
