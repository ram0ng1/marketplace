<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Product;

/**
 * POST   /marketplace/admin/products/{id}/screenshots   body: file (multipart) → adiciona uma screenshot
 * DELETE /marketplace/admin/products/{id}/screenshots   body: filename           → remove a screenshot
 *
 * Múltiplas imagens gerenciadas em `products.screenshots` (JSON array de filenames).
 */
class ProductScreenshotsController extends AbstractAdminController
{
    public const MAX_SCREENSHOTS = 20;

    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $method = strtoupper($request->getMethod());
        return match ($method) {
            'POST'   => $this->add($request, $product),
            'DELETE' => $this->remove($request, $product),
            default  => new JsonResponse(['error' => 'method_not_allowed'], 405),
        };
    }

    protected function add(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $existing = is_array($product->screenshots) ? $product->screenshots : [];
        if (count($existing) >= self::MAX_SCREENSHOTS) {
            return new JsonResponse(['error' => 'max_reached', 'max' => self::MAX_SCREENSHOTS], 422);
        }

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        if (! $file) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $ext = strtolower(pathinfo((string) $file->getClientFilename(), PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $dir = $this->paths->public . '/assets/marketplace';
        if (! is_dir($dir)) mkdir($dir, 0775, true);

        $filename = 'screen_' . $product->id . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $file->moveTo($dir . '/' . $filename);

        $existing[] = $filename;
        $product->screenshots = array_values($existing);
        $product->save();

        return new JsonResponse(['data' => [
            'filename'    => $filename,
            'url'         => '/assets/marketplace/' . $filename,
            'screenshots' => $product->screenshots,
        ]]);
    }

    protected function remove(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $body = (array) $request->getParsedBody();
        $filename = trim((string) ($body['filename'] ?? ''));
        if ($filename === '') {
            return new JsonResponse(['error' => 'missing_filename'], 422);
        }
        // Só aceita filename simples (anti path traversal)
        if (basename($filename) !== $filename) {
            return new JsonResponse(['error' => 'invalid_filename'], 422);
        }

        $current = is_array($product->screenshots) ? $product->screenshots : [];
        if (! in_array($filename, $current, true)) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        @unlink($this->paths->public . '/assets/marketplace/' . $filename);
        $product->screenshots = array_values(array_filter($current, fn ($f) => $f !== $filename));
        $product->save();

        return new JsonResponse(['data' => ['screenshots' => $product->screenshots]]);
    }
}
