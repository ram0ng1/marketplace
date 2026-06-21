<?php

namespace Ramon\Marketplace\Job;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Service\ZipPostProcessor;

/**
 * Flarum 2 não inclui `illuminate/foundation`, então o trait
 * `Dispatchable` não está disponível. O caller injeta
 * `Illuminate\Contracts\Bus\Dispatcher` e chama `dispatch(new $job)` —
 * mesmo padrão de [[ProcessStripeEventJob]].
 */
class ProcessUploadedZipJob implements ShouldQueue
{
    use Queueable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;
    public int $timeout = 600;

    /**
     * `$zipRelativePath` é o caminho RELATIVO ao disco `marketplace-private`
     * (ex.: `digital/dl_42_ab12.zip`) — nunca um caminho absoluto. O caminho
     * absoluto é resolvido dentro de `handle()` via `FilesystemFactory`, para
     * que o payload serializado na fila continue portátil entre nós/workers
     * com layouts de armazenamento distintos.
     */
    public function __construct(
        public int $digitalProductId,
        public string $zipRelativePath,
        public bool $stripAndObfuscate,
        public ?string $packageName,
        public bool $isSaas,
    ) {}

    public function handle(ZipPostProcessor $processor, LoggerInterface $logger, FilesystemFactory $filesystem): void
    {
        $digital = DigitalProduct::find($this->digitalProductId);
        if (! $digital) return;

        $digital->processing_status = 'processing';
        $digital->processing_error  = null;
        $digital->save();

        try {
            $zipPath = $filesystem->disk('marketplace-private')->path($this->zipRelativePath);
            $processor->process($zipPath, $this->stripAndObfuscate, $this->packageName, $this->isSaas);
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
