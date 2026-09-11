<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Product;

/**
 * Desliga o toggle `sale_active` das promoções cuja `sale_ends_at` já passou.
 * A promoção já deixa de valer no preço assim que a janela fecha
 * (Product::isOnSale checa a data), então este comando é sobre ESTADO: o
 * admin abre o produto e vê o toggle desligado, sem ter que lembrar de
 * desligar à mão. Agendado a cada 15 minutos; idempotente.
 */
class ExpireSalesCommand extends AbstractCommand
{
    public function __construct(protected LoggerInterface $logger)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:expire-sales')
            ->setDescription('Desliga promoções de produto cuja data de término já passou.');
    }

    protected function fire(): int
    {
        $count = Product::deactivateExpiredSales();

        if ($count > 0) {
            $this->logger->info('[marketplace] expire-sales: promoções desligadas', ['count' => $count]);
        }
        $this->info("Marketplace expire-sales: {$count} promoção(ões) desligada(s).");

        return 0;
    }
}
