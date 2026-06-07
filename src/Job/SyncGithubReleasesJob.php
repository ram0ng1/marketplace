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

    public function handle(GitHubReleaseImporter $importer, LoggerInterface $logger): void
    {
        $product = Product::find($this->productId);
        if (! $product || ! $product->isGithubBacked()) return;

        $summary = $importer->importReleases($product, $this->force);
        $importer->fetchReadme($product);

        $logger->info('[marketplace] github sync done', [
            'product_id' => $product->id,
            'summary'    => $summary,
        ]);
    }
}
