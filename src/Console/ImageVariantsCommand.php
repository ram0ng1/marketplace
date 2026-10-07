<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Image\ProductImageVariants;
use Symfony\Component\Console\Input\InputOption;

/**
 * Gera as variantes WebP das imagens de produto e bundle já existentes (os
 * uploads novos já nascem com elas). Idempotente: só cria o que falta, a menos
 * que receba `--force`.
 */
class ImageVariantsCommand extends AbstractCommand
{
    public function __construct(
        protected ProductImageVariants $variants,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:image-variants')
            ->setDescription('Gera as variantes WebP (lg/sm) das imagens de produto e bundle.')
            ->addOption('force', null, InputOption::VALUE_NONE, 'Regera mesmo as variantes que já existem.');
    }

    protected function fire(): int
    {
        $force = (bool) $this->input->getOption('force');

        $files = Product::query()->whereNotNull('image')->pluck('image')
            ->merge(Bundle::query()->whereNotNull('image')->pluck('image'))
            ->filter(fn ($f) => is_string($f) && ProductImageVariants::supports($f))
            ->unique()
            ->values();

        $ok = 0;
        foreach ($files as $file) {
            if ($this->variants->generate($file, $force)) {
                $ok++;
            } else {
                $this->info("  sem variante: {$file}");
            }
        }

        $this->info("Marketplace image-variants: {$ok}/{$files->count()} imagem(ns) com variantes.");

        return 0;
    }
}
