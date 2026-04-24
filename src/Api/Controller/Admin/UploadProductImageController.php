<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Product;

class UploadProductImageController extends AbstractAdminController
{
    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $ext = pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: 'jpg';
        $ext = strtolower($ext);
        if (! in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $dir = $this->paths->public . '/assets/marketplace';
        if (! is_dir($dir)) mkdir($dir, 0775, true);
        $filename = 'prod_' . $product->id . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $file->moveTo($dir . '/' . $filename);

        $product->image = $filename;
        $product->save();

        return new JsonResponse(['data' => ['image' => $filename, 'url' => '/assets/marketplace/' . $filename]]);
    }
}
