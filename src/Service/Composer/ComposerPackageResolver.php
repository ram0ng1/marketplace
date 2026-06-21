<?php

namespace Ramon\Marketplace\Service\Composer;

use Flarum\Foundation\Paths;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\OrderItem;

/**
 * Resolve o caminho em disco do pacote ZIP para um `OrderItem`. Quando a
 * query inclui `v=...` tenta primeiro a `DigitalVersion` correspondente;
 * caindo no `DigitalProduct->file_path` corrente em seguida. Devolve
 * `null` quando nenhum candidato existe em disco.
 */
class ComposerPackageResolver
{
    public function __construct(
        protected Paths $paths,
        protected FilesystemFactory $filesystem,
    ) {}

    public function resolve(OrderItem $item, string $requestedVersion): ?string
    {
        $storageDir = $this->storageDir();

        $filePath = null;
        if ($requestedVersion !== '') {
            $v = DigitalVersion::where('product_id', $item->product_id)
                ->where('version', $requestedVersion)
                ->first();
            if ($v) {
                $filePath = $storageDir . '/' . basename($v->file_path);
            }
        }
        if (! $filePath || ! is_file($filePath)) {
            $current = (string) ($item->product->digital->file_path ?? '');
            $filePath = $current !== '' ? $storageDir . '/' . basename($current) : null;
        }

        return ($filePath && is_file($filePath)) ? $filePath : null;
    }

    public function storageDir(): string
    {
        return $this->filesystem->disk('marketplace-private')->path('digital');
    }
}
