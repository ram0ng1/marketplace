<?php

namespace Ramon\Marketplace\Job;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\GitHubReleaseImporter;

/**
 * Importa releases + README do GitHub para um produto, de forma
 * assíncrona. Flarum 2 não tem o trait Dispatchable; o caller injeta o
 * Bus\Dispatcher e chama dispatch(new SyncGithubReleasesJob($id)).
 */
class SyncGithubReleasesJob implements ShouldQueue
{
    use Queueable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;
    public int $timeout = 600;

    public function __construct(
        public int $productId,
        public bool $force = false,
    ) {}

    /**
     * @return array{imported:int, skipped:int, failed:int, truncated:bool}
     */
    public function handle(GitHubReleaseImporter $importer, LoggerInterface $logger): array
    {
        $empty = ['imported' => 0, 'skipped' => 0, 'failed' => 0, 'truncated' => false];

        $product = Product::query()->find($this->productId);
        if (! $product || ! $product->isGithubBacked()) return $empty;

        $summary = $importer->importReleases($product, $this->force);
        $importer->fetchReadme($product);

        $logger->info('[marketplace] github sync done', [
            'product_id' => $product->id,
            'summary'    => $summary,
        ]);

        return $summary;
    }
}
