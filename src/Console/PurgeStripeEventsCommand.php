<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\StripeEvent;
use Symfony\Component\Console\Input\InputOption;

/**
 * Apaga rows antigas de `marketplace_stripe_events`. O `raw_body` guarda o
 * payload bruto da Stripe (e-mails de cliente, valores de faturamento,
 * metadados de assinatura — PII), então sem uma janela de retenção a tabela
 * acumula PII indefinidamente. Espelha o {@see PurgeTelemetryCommand}.
 *
 * Só remove eventos já finalizados com sucesso (`processing_status = 'done'`):
 * `queued`/`processing` ainda podem rodar e `failed` é mantido para
 * diagnóstico.
 */
class PurgeStripeEventsCommand extends AbstractCommand
{
    public function __construct(protected SettingsRepositoryInterface $settings)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:purge-stripe-events')
            ->setDescription('Apaga eventos Stripe processados antigos da tabela marketplace_stripe_events.')
            ->addOption('days', null, InputOption::VALUE_REQUIRED,
                'Idade mínima em dias (default: setting marketplace.stripe_events_retain_days)')
            ->addOption('dry-run', null, InputOption::VALUE_NONE,
                'Mostra quantas rows seriam afetadas sem executar.');
    }

    protected function fire(): int
    {
        $days = (int) ($this->input->getOption('days')
            ?? $this->settings->get('marketplace.stripe_events_retain_days', '90'));
        $days = max(7, min(3650, $days));
        $dryRun = (bool) $this->input->getOption('dry-run');

        $cutoff = Carbon::now()->subDays($days);
        $query = StripeEvent::where('processing_status', 'done')
            ->where('created_at', '<', $cutoff);

        if ($dryRun) {
            $count = (clone $query)->count();
            $this->output->writeln(sprintf(
                '[dry-run] %d eventos Stripe (status=done) mais velhos que %d dias seriam apagados (cutoff: %s).',
                $count, $days, $cutoff->toIso8601String()
            ));
            return 0;
        }

        $deleted = $query->delete();
        $this->info(sprintf('Purge concluído: %d eventos Stripe apagados (>= %d dias, status=done).', $deleted, $days));
        return 0;
    }
}
