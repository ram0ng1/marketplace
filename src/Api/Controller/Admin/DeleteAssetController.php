<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalAsset;

class DeleteAssetController extends AbstractAdminController
{
    public function __construct(protected Paths $paths) {}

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

        $base = realpath($this->paths->storage . '/marketplace/digital-assets');
        if ($base !== false && is_string($asset->path) && $asset->path !== ''
            && ! str_contains($asset->path, "\0") && ! str_contains($asset->path, '://')) {
            $target = realpath($base . DIRECTORY_SEPARATOR . basename($asset->path));
            if ($target !== false
                && str_starts_with($target . DIRECTORY_SEPARATOR, $base . DIRECTORY_SEPARATOR)) {
                @unlink($target);
            }
        }
        $asset->delete();

        return new JsonResponse(['data' => ['deleted' => true]]);
    }
}
