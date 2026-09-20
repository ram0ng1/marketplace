<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\Foundation\Paths;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Ramon\Marketplace\Service\IntegrityInjector;
use Ramon\Marketplace\Service\Zip\ZipExtractor;
use Ramon\Marketplace\Service\Zip\ZipFsHelper;
use Ramon\Marketplace\Service\Zip\ZipRepacker;
use Symfony\Component\Console\Input\InputOption;

/**
 * Recalcula o mapa de integridade embutido nos ZIPs já armazenados.
 *
 * ZIPs processados antes da correção da ordem do pipeline saíram com o mapa
 * calculado ANTES do `php_strip_whitespace`, então o pacote entregue se
 * auto-invalida no comprador (extensão ativa, nada aparece, licença nunca é
 * consultada). Reprocessar do zero não é opção — o upload original não é
 * guardado —, mas o mapa pode ser refeito sobre os bytes atuais.
 *
 * Reescrever o ZIP muda o mtime, e o cache `personalized/` é chaveado por
 * mtime: as cópias por cliente são regeneradas sozinhas no próximo download.
 */
class RepairIntegrityCommand extends AbstractCommand
{
    use ZipFsHelper;

    public function __construct(
        protected Paths $paths,
        protected FilesystemFactory $filesystem,
        protected IntegrityInjector $integrity,
        protected ZipExtractor $extractor,
        protected ZipRepacker $repacker,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:repair-integrity')
            ->setDescription('Recalcula o mapa de integridade dos ZIPs de produtos já armazenados.')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Só lista os ZIPs com mapa divergente, sem reescrever.');
    }

    protected function fire(): int
    {
        $dryRun = (bool) $this->input->getOption('dry-run');
        $dir = $this->filesystem->disk('marketplace-private')->path('digital');

        $repaired = 0;
        $clean    = 0;
        $skipped  = 0;

        foreach ((array) glob($dir . '/*.zip') as $zipPath) {
            if (! is_string($zipPath) || ! is_file($zipPath) || is_link($zipPath)) continue;

            $tmpDir = $this->resolveTmpBase() . '/mp_ri_' . bin2hex(random_bytes(8));
            @mkdir($tmpDir, 0700, true);

            try {
                $this->extractor->extract($zipPath, $tmpDir);
            } catch (\Throwable $e) {
                $this->rrmdir($tmpDir);
                $this->output->writeln(sprintf('[skip] %s: %s', basename($zipPath), $e->getMessage()));
                $skipped++;
                continue;
            }

            $root  = $this->detectExtensionRoot($tmpDir);
            $stale = $this->integrity->stale($root);

            // Sem manifesto: ZIP sem licença injetada (produto sem package_name).
            if ($stale === null) {
                $this->rrmdir($tmpDir);
                $skipped++;
                continue;
            }

            if ($stale === []) {
                $this->rrmdir($tmpDir);
                $clean++;
                continue;
            }

            if ($dryRun) {
                $this->rrmdir($tmpDir);
                $this->output->writeln(sprintf('[dry-run] %s: %d arquivos divergentes', basename($zipPath), count($stale)));
                $repaired++;
                continue;
            }

            if ($this->integrity->rehash($root)['file'] === null) {
                $this->rrmdir($tmpDir);
                $this->output->writeln(sprintf('[skip] %s: não foi possível regravar o manifesto', basename($zipPath)));
                $skipped++;
                continue;
            }

            $this->repacker->repack($zipPath, $tmpDir);
            $this->output->writeln(sprintf('[ok] %s: mapa refeito (%d arquivos divergiam)', basename($zipPath), count($stale)));
            $repaired++;
        }

        $this->info(sprintf(
            $dryRun
                ? 'Dry-run: %d com mapa divergente, %d íntegros, %d ignorados.'
                : 'Reparo concluído: %d refeitos, %d já íntegros, %d ignorados.',
            $repaired,
            $clean,
            $skipped,
        ));

        return 0;
    }
}
