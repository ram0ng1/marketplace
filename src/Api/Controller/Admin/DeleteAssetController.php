<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalAsset;

/**
 * Admin remove um asset do pool. Só permite delete se ainda não foi
 * claimed — pra não quebrar download de comprador que já tem direito a
 * esse arquivo específico. Pra "revogar" um asset já entregue, melhor é
 * tratar do lado do pedido (cancelar/revogar order_item).
 */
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

        // §13.4 defense-in-depth: realpath + prefix check.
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
