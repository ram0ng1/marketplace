<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

/**
 * GET /marketplace/admin/products/{id}/versions
 * Lista todas as versões históricas do produto (mais recente primeiro).
 */
class ListVersionsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();

        $currentVersion = $product->digital?->version;

        $versions = DigitalVersion::where('product_id', $product->id)
            ->orderByDesc('released_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($v) => [
                'id'                => $v->id,
                'version'           => $v->version,
                'file_path'         => $v->file_path,
                'original_filename' => $v->original_filename,
                'file_size'         => $v->file_size,
                'changelog'         => $v->changelog,
                'released_at'       => $v->released_at?->toIso8601String(),
                'is_current'        => $v->version === $currentVersion,
            ]);

        return new JsonResponse([
            'data'    => $versions,
            'current' => $currentVersion,
        ]);
    }
}
