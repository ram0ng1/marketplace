<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\GitHubReleaseImporter;
use Symfony\Component\Console\Input\InputOption;

/**
 * Sincroniza releases + README do GitHub para os produtos Composer que
 * têm github_repo. Roda no agendador (de hora em hora) e também sob demanda —
 * assim uma release nova aparece como versão sem precisar do import manual no
 * admin. A importação é idempotente por (product_id, github_release_id).
 */
class SyncGithubReleasesCommand extends AbstractCommand
{
    public function __construct(
        protected GitHubReleaseImporter $importer,
        protected SettingsRepositoryInterface $settings,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:sync-github-releases')
            ->setDescription('Importa releases e README do GitHub para produtos Composer vinculados a um repositório.')
            ->addOption('product', 'p', InputOption::VALUE_REQUIRED, 'Limita a um único produto pelo id.')
            ->addOption('force', 'f', InputOption::VALUE_NONE, 'Reimporta releases já existentes.');
    }

    protected function fire(): int
    {
        if (! (bool) $this->settings->get('marketplace.github_release_sync_enabled', '1')) {
            $this->info('[marketplace:sync-github-releases] disabled by setting.');
            return 0;
        }

        $force = (bool) $this->input->getOption('force');
        $only = $this->input->getOption('product');

        $query = Product::query()
            ->where('type', 'digital')
            ->whereNotNull('github_repo')
            ->whereNotNull('package_name');
        if ($only) $query->where('id', (int) $only);

        $products = $query->get();
        if ($products->isEmpty()) {
            $this->info('[marketplace:sync-github-releases] no github-backed products found.');
            return 0;
        }

        $totImported = $totSkipped = $totFailed = 0;
        foreach ($products as $product) {
            $summary = $this->importer->importReleases($product, $force);
            $this->importer->fetchReadme($product);
            $totImported += $summary['imported'];
            $totSkipped += $summary['skipped'];
            $totFailed += $summary['failed'];
            $this->info(sprintf(
                '[marketplace:sync-github-releases] #%d %s — imported=%d skipped=%d failed=%d',
                $product->id,
                $product->github_repo,
                $summary['imported'],
                $summary['skipped'],
                $summary['failed']
            ));
        }

        $this->info(sprintf(
            '[marketplace:sync-github-releases] done — imported=%d skipped=%d failed=%d',
            $totImported,
            $totSkipped,
            $totFailed
        ));
        return 0;
    }
}
