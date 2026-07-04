<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\MarketplacePayout;
use Ramon\Marketplace\Service\SellerSettlement;
use Symfony\Component\Console\Input\InputOption;

/**
 * Libera os repasses retidos em escrow cuja janela de reembolso já venceu.
 * Enquanto o payout está `held` com release_at no futuro, o dinheiro fica na
 * conta plataforma; se o comprador for reembolsado na janela, o held é cancelado
 * e o Transfer nunca sai — evitando o clawback de Transfer em conta Connect no
 * Brasil, que geraria saldo negativo.
 *
 * Idempotente: {@see SellerSettlement::releaseHeldPayout} revalida release_at
 * vencido, pedido pago, ausência de reembolso em aberto e payouts liberados na
 * conta antes de criar o Transfer; um payout já `paid` é ignorado. O conjunto é
 * limitado — só payouts de escrow (release_at não nulo) com a janela vencida; os
 * que permanecem `held` (conta bloqueada, reembolso pendente) reentram na
 * próxima varredura.
 */
class ReleaseHeldPayoutsCommand extends AbstractCommand
{
    public function __construct(
        protected SellerSettlement $settlement,
        protected LoggerInterface $logger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:release-held-payouts')
            ->setDescription('Libera repasses retidos em escrow cuja janela de reembolso venceu.')
            ->addOption('dry-run', null, InputOption::VALUE_NONE,
                'Mostra quantos repasses venceram o escrow sem executar.');
    }

    protected function fire(): int
    {
        $dryRun = (bool) $this->input->getOption('dry-run');
        $now = Carbon::now();

        $query = MarketplacePayout::query()
            ->where('status', MarketplacePayout::STATUS_HELD)
            ->whereNotNull('release_at')
            ->where('release_at', '<=', $now);

        if ($dryRun) {
            $count = (clone $query)->count();
            $this->info(sprintf(
                '[dry-run] %d repasses retidos venceram o escrow e seriam avaliados para liberação.',
                $count
            ));
            return 0;
        }

        $released = 0;
        foreach ((clone $query)->orderBy('id')->pluck('id') as $id) {
            $payout = MarketplacePayout::query()->find((int) $id);
            if ($payout === null) {
                continue;
            }
            $this->settlement->releaseHeldPayout($payout);
            $payout->refresh();
            if ($payout->status === MarketplacePayout::STATUS_PAID) {
                $released++;
            }
        }

        $msg = sprintf('Marketplace: %d repasses liberados do escrow.', $released);
        $this->info($msg);
        $this->logger->info('[marketplace] ' . $msg);
        return 0;
    }
}
