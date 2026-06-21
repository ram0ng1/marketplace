<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalAsset;

class DeleteAssetController extends AbstractAdminController
{
    protected const SUBDIR = 'digital-assets';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $assetId = (int) ($request->getQueryParams()['asset'] ?? 0);
        $asset = DigitalAsset::find($assetId);
        if (! $asset) throw new RouteNotFoundException();
        if ($asset->isClaimed()) {
            return new JsonResponse([
                'error'   => 'asset_claimed',
                'message' => 'Este arquivo já foi entregue a um comprador e não pode ser removido.',
            ], 409);
        }

        $path = is_string($asset->path) ? $asset->path : '';
        if ($path !== ''
            && ! str_contains($path, "\0")
            && ! str_contains($path, '://')
            && ! str_starts_with($path, '.')
            && basename($path) === $path) {
            $key = self::SUBDIR.'/'.$path;
            $disk = $this->filesystem->disk('marketplace-private');
            if ($disk->exists($key)) {
                $disk->delete($key);
            }
        }
        $asset->delete();

        return new JsonResponse(['data' => ['deleted' => true]]);
    }
}
