<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\LicenseObfuscator;

class DownloadVersionController extends AbstractAdminController
{
    /** Limite de downloads por janela. */
    protected const MAX_DOWNLOADS = 30;
    /** Janela em segundos. */
    protected const WINDOW_SECONDS = 300;

    protected const ADMIN_PREVIEW_KEY = 'ADMIN_PREVIEW_KEY_NOT_VALID';

    public function __construct(
        protected Paths $paths,
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
        protected LicenseObfuscator $obfuscator,
        protected FilesystemFactory $filesystem,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);

        $productId = (int) ($request->getQueryParams()['product'] ?? 0);
        $version   = (string) ($request->getQueryParams()['version'] ?? '');
        $obfuscated = (string) ($request->getQueryParams()['obfuscated'] ?? '') === '1';

        if ($productId <= 0 || $version === '') {
            return new JsonResponse(['error' => 'invalid_params'], 422);
        }

        $bucket = sprintf('mp.admin.dlver.%d', $actor->id);
        $tries  = (int) $this->cache->get($bucket, 0);
        if ($tries >= self::MAX_DOWNLOADS) {
            $this->logger->warning('[marketplace] admin download rate-limited', [
                'actor_id' => $actor->id,
                'product'  => $productId,
                'version'  => $version,
                'tries'    => $tries,
            ]);
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $tries + 1, self::WINDOW_SECONDS);

        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $row = DigitalVersion::where('product_id', $productId)
            ->where('version', $version)
            ->first();

        if (! $row) {
            $product->loadMissing('digital');
            if ($product->digital && $product->digital->version === $version) {
                $row = (object) [
                    'file_path'         => $product->digital->file_path,
                    'original_filename' => $product->digital->original_filename,
                    'file_size'         => $product->digital->file_size,
                    'mime_type'         => $product->digital->mime_type ?? 'application/zip',
                ];
            } else {
                throw new RouteNotFoundException();
            }
        }

        $storageDir = $this->filesystem->disk('marketplace-private')->path('digital');
        $filePath   = $storageDir . '/' . basename((string) $row->file_path);

        if (! is_file($filePath)) {
            $this->logger->warning('[marketplace] admin download: file missing on disk', [
                'product_id' => $productId,
                'version'    => $version,
                'expected'   => $filePath,
            ]);
            return new TextResponse('File missing on server', 500);
        }

        if ($obfuscated) {
            $previewZip = $this->obfuscator->buildObfuscatedZip(
                $filePath,
                self::ADMIN_PREVIEW_KEY,
                cacheKey: 'admin|' . $productId . '|' . $version,
                cacheBucket: 'admin-preview',
            );
            if (! $previewZip || ! is_file($previewZip)) {
                $this->logger->warning('[marketplace] admin obfuscated preview build failed', [
                    'product_id' => $productId,
                    'version'    => $version,
                ]);
                return new TextResponse('Could not build obfuscated preview', 500);
            }
            $filePath = $previewZip;
        }

        $original = (string) ($row->original_filename ?: basename($filePath));
        if ($obfuscated) {
            $original = preg_replace('/(\.zip)$/i', '-obfuscated$1', $original);
        }
        $safeName = preg_replace('/[\r\n"\\\\]+/', '', $original) ?: 'package.zip';

        $this->logger->info('[marketplace] admin downloaded version', [
            'actor_id'   => $actor->id,
            'product_id' => $productId,
            'version'    => $version,
            'variant'    => $obfuscated ? 'obfuscated' : 'original',
            'file'       => basename($filePath),
        ]);

        $disk = $this->filesystem->disk('marketplace-cache');
        $relative = $this->toCacheRelative($filePath);
        if (! $disk->exists($relative)) {
            return new TextResponse('File unreadable', 500);
        }
        $fh = $disk->readStream($relative);
        if (! is_resource($fh)) {
            return new TextResponse('File unreadable', 500);
        }

        return new Response(new Stream($fh), 200, [
            'Content-Type'        => $row->mime_type ?: 'application/zip',
            'Content-Length'      => (string) $disk->size($relative),
            'Content-Disposition' => 'attachment; filename="' . $safeName . '"',
            'Cache-Control'       => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Converte o path absoluto (ZIP original sob `marketplace-private` OU
     * preview obfuscada sob `admin-preview/`) para o path relativo ao root
     * do disco `marketplace-cache` (`<storage>/marketplace`). Ambos os
     * buckets vivem sob esse root.
     */
    protected function toCacheRelative(string $absolutePath): string
    {
        $root = rtrim($this->paths->storage . '/marketplace', '/\\');
        $normalized = str_replace('\\', '/', $absolutePath);
        $normalizedRoot = str_replace('\\', '/', $root);

        if (str_starts_with($normalized, $normalizedRoot . '/')) {
            return ltrim(substr($normalized, strlen($normalizedRoot)), '/');
        }
        return basename($absolutePath);
    }
}
