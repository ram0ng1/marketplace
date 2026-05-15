<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Flarum\Foundation\Paths;
use Symfony\Component\Console\Input\InputOption;

/**
 * php flarum marketplace:cleanup-zips [--days=7] [--dry-run]
 *
 * Limpa ZIPs personalizados (com license_key injetada) que ficaram
 * cacheados em `storage/marketplace/personalized/`. Cada download
 * Composer cria um ZIP único por (orderItem, hash da chave) — sem
 * limpeza, isso cresce indefinidamente conforme novos downloads.
 *
 * Estratégia: apaga arquivos com mtime mais velho que --days dias
 * (default 7). Se um cliente baixar de novo, o controller recria.
 *
 * Recomendado rodar via cron diário:
 *   0 3 * * * php /path/flarum marketplace:cleanup-zips --days=7
 */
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
        // Limpa AMBOS buckets — `personalized` (cache do download cliente)
        // e `admin-preview` (cache da preview obfuscada do admin).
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
                // §13.3: defesa contra symlink-swap TOCTOU. is_link() check
                // primeiro pra recusar antes do realpath; depois confirmar
                // que o realpath ainda está dentro do baseReal (atacante
                // que conseguiu drop um symlink durante a janela não
                // consegue persuadir o cron a unlinkar fora).
                if (is_link($file)) continue;
                $real = realpath($file);
                if ($real === false) continue;
                if (! str_starts_with($real . DIRECTORY_SEPARATOR, $baseReal . DIRECTORY_SEPARATOR)) continue;
                $mtime = (int) @filemtime($real);
                if ($mtime <= 0 || $mtime > $cutoff) continue;
                $size = (int) @filesize($real);
                if ($dryRun) {
                    $this->line(sprintf(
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
