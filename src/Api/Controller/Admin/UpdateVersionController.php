<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

/**
 * PATCH /marketplace/admin/products/{product}/versions/{version}
 * body: { changelog?: string, make_current?: bool }
 *
 * Edita o changelog de uma versão existente OU promove-a a "current"
 * (atualiza o DigitalProduct para apontar pra esse version + file_path).
 */
class UpdateVersionController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product'] ?? 0);
        $versionNum = (string) ($request->getQueryParams()['version'] ?? '');

        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        $version = DigitalVersion::where('product_id', $productId)
            ->where('version', $versionNum)
            ->first();
        if (! $version) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();
        $touched = false;

        if (array_key_exists('changelog', $body)) {
            $version->changelog = (string) $body['changelog'] ?: null;
            $touched = true;
        }

        if (! empty($body['make_current'])) {
            $digital = DigitalProduct::firstOrNew(['product_id' => $productId]);
            $digital->version = $version->version;
            $digital->file_path = $version->file_path;
            $digital->original_filename = $version->original_filename;
            $digital->file_size = $version->file_size;
            $digital->mime_type = $version->mime_type;
            $digital->changelog = $version->changelog;
            $digital->version_updated_at = Carbon::now();
            if (! $digital->download_limit) $digital->download_limit = 5;
            $digital->save();
            $touched = true;
        }

        if ($touched) $version->save();

        return new JsonResponse(['data' => [
            'id'        => $version->id,
            'version'   => $version->version,
            'changelog' => $version->changelog,
        ]]);
    }
}
