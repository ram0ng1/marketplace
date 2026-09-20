<?php

namespace Ramon\Marketplace\Console;

use Carbon\Carbon;
use Flarum\Console\AbstractCommand;
use Flarum\Settings\SettingsRepositoryInterface;
use Ramon\Marketplace\LicenseTelemetry;
use Symfony\Component\Console\Input\InputOption;

class PurgeTelemetryCommand extends AbstractCommand
{
    public function __construct(protected SettingsRepositoryInterface $settings)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:purge-telemetry')
            ->setDescription('Apaga rows antigas da tabela license_telemetry.')
            ->addOption('days', null, InputOption::VALUE_REQUIRED,
                'Idade mínima em dias (default: setting marketplace.telemetry_retain_days)')
            ->addOption('dry-run', null, InputOption::VALUE_NONE,
                'Mostra quantas rows seriam afetadas sem executar.');
    }

    protected function fire(): int
    {
        $days = (int) ($this->input->getOption('days')
            ?? $this->settings->get('marketplace.telemetry_retain_days', '90'));
        $days = max(7, min(3650, $days));
        $dryRun = (bool) $this->input->getOption('dry-run');

        $cutoff = Carbon::now()->subDays($days);
        $query = LicenseTelemetry::where('recorded_at', '<', $cutoff);

        if ($dryRun) {
            $count = (clone $query)->count();
            $this->output->writeln(sprintf(
                '[dry-run] %d rows mais velhas que %d dias seriam apagadas (cutoff: %s).',
                $count, $days, $cutoff->toIso8601String()
            ));
            return 0;
        }

        $deleted = $query->delete();
        $this->info(sprintf('Purge concluído: %d rows apagadas (>= %d dias).', $deleted, $days));
        return 0;
    }
}
