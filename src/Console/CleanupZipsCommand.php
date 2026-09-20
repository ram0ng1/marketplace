<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\Foundation\Paths;
use Symfony\Component\Console\Input\InputOption;

class CleanupZipsCommand extends AbstractCommand
{
    public function __construct(protected Paths $paths)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:cleanup-zips')
            ->setDescription('Apaga ZIPs personalizados antigos do cache.')
            ->addOption('days', null, InputOption::VALUE_REQUIRED, 'Idade mínima em dias', '7')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Lista o que seria apagado, sem executar.');
    }

    protected function fire(): int
    {
        $days   = max(1, (int) $this->input->getOption('days'));
        $dryRun = (bool) $this->input->getOption('dry-run');
        $dirs = [
            $this->paths->storage . '/marketplace/personalized',
            $this->paths->storage . '/marketplace/admin-preview',
        ];

        $cutoff = time() - ($days * 86400);
        $count = 0;
        $bytes = 0;

        foreach ($dirs as $dir) {
            if (! is_dir($dir)) continue;
            $baseReal = realpath($dir);
            if ($baseReal === false) continue;
            foreach ((array) glob($dir . '/*.zip') as $file) {
                if (! is_file($file)) continue;
                if (is_link($file)) continue;
                $real = realpath($file);
                if ($real === false) continue;
                if (! str_starts_with($real . DIRECTORY_SEPARATOR, $baseReal . DIRECTORY_SEPARATOR)) continue;
                $mtime = (int) @filemtime($real);
                if ($mtime <= 0 || $mtime > $cutoff) continue;
                $size = (int) @filesize($real);
                if ($dryRun) {
                    $this->output->writeln(sprintf(
                        '[dry-run] %s/%s (%s, %d days old)',
                        basename($dir),
                        basename($real),
                        $this->humanBytes($size),
                        (int) ((time() - $mtime) / 86400),
                    ));
                } else {
                    if (@unlink($real)) {
                        $count++;
                        $bytes += $size;
                    }
                }
            }
        }

        if ($dryRun) {
            $this->info('Dry-run terminou — nada foi apagado.');
        } else {
            $this->info(sprintf('Limpeza concluída: %d arquivos, %s liberados.', $count, $this->humanBytes($bytes)));
        }

        return 0;
    }

    protected function humanBytes(int $bytes): string
    {
        if ($bytes < 1024) return $bytes . ' B';
        if ($bytes < 1024 * 1024) return round($bytes / 1024, 1) . ' KB';
        if ($bytes < 1024 * 1024 * 1024) return round($bytes / (1024 * 1024), 1) . ' MB';
        return round($bytes / (1024 * 1024 * 1024), 2) . ' GB';
    }
}
