<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Service\Product\TrendingScoreRefresher;

/**
 * Recalcula `marketplace_products.trending_score` (vendas pagas nos últimos
 * 30 dias) num único agregado. Agendado a cada 15 minutos; idempotente.
 */
class RefreshTrendingScoresCommand extends AbstractCommand
{
    public function __construct(
        protected TrendingScoreRefresher $refresher,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:refresh-trending')
            ->setDescription('Recalcula a pontuação "em alta" (vendas pagas em 30 dias) dos produtos.');
    }

    protected function fire(): int
    {
        $changed = $this->refresher->refresh();

        if ($changed > 0) {
            $this->logger->info('[marketplace] refresh-trending: pontuações atualizadas', ['changed' => $changed]);
        }
        $this->info("Marketplace refresh-trending: {$changed} produto(s) atualizado(s).");

        return 0;
    }
}
