<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

class DeleteVersionController extends AbstractAdminController
{
    protected const SUBDIR = 'digital';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product'] ?? 0);
        $versionNum = (string) ($request->getQueryParams()['version'] ?? '');

        $product = Product::with('digital')->find($productId);
        if (! $product) throw new RouteNotFoundException();

        $version = DigitalVersion::where('product_id', $productId)
            ->where('version', $versionNum)
            ->first();
        if (! $version) throw new RouteNotFoundException();

        $deletedFilePath = $version->file_path;
        $wasCurrent = $product->digital?->version === $version->version;

        $version->delete();

        $stillUsed = DigitalVersion::where('product_id', $productId)
            ->where('file_path', $deletedFilePath)
            ->exists();

        if (! $stillUsed
            && is_string($deletedFilePath) && $deletedFilePath !== ''
            && ! str_contains($deletedFilePath, "\0")
            && ! str_contains($deletedFilePath, '://')) {
            $bn = basename($deletedFilePath);
            if ($bn !== '' && ! str_starts_with($bn, '.') && $bn === $deletedFilePath) {
                $disk = $this->filesystem->disk('marketplace-private');
                $key = self::SUBDIR.'/'.$bn;
                if ($disk->exists($key)) {
                    $disk->delete($key);
                }
            }
        }

        if ($wasCurrent) {
            $next = DigitalVersion::where('product_id', $productId)
                ->orderByDesc('released_at')
                ->orderByDesc('id')
                ->first();

            $digital = DigitalProduct::firstOrNew(['product_id' => $productId]);
            if ($next) {
                $digital->version = $next->version;
                $digital->file_path = $next->file_path;
                $digital->original_filename = $next->original_filename;
                $digital->file_size = $next->file_size;
                $digital->mime_type = $next->mime_type;
                $digital->changelog = $next->changelog;
                $digital->save();
            } elseif ($digital->exists) {
                $digital->version = null;
                $digital->file_path = null;
                $digital->original_filename = null;
                $digital->file_size = 0;
                $digital->save();
            }
        }

        return new JsonResponse(['data' => ['deleted' => true, 'promoted' => $wasCurrent]]);
    }
}
