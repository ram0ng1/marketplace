<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Carbon\Carbon;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;

class UploadDigitalFileController extends AbstractAdminController
{
    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file) return new JsonResponse(['error' => 'no_file'], 422);

        $body = (array) $request->getParsedBody();
        $limit = (int) ($body['download_limit'] ?? 5);
        $version = trim((string) ($body['version'] ?? ''));
        $changelog = (string) ($body['changelog'] ?? '');

        $dir = $this->paths->storage . '/marketplace/digital';
        if (! is_dir($dir)) mkdir($dir, 0775, true);

        $original = $file->getClientFilename() ?: 'file.bin';
        $ext = pathinfo($original, PATHINFO_EXTENSION) ?: 'bin';
        $stored = 'dl_' . $product->id . '_' . bin2hex(random_bytes(6)) . '.' . strtolower($ext);
        $file->moveTo($dir . '/' . $stored);

        $payload = [
            'file_path'        => $stored,
            'original_filename'=> $original,
            'file_size'        => (int) filesize($dir . '/' . $stored),
            'mime_type'        => $file->getClientMediaType(),
            'download_limit'   => max(0, $limit),
        ];
        if ($version !== '') {
            $payload['version'] = $version;
            $payload['version_updated_at'] = Carbon::now();
        }
        if ($changelog !== '') {
            $payload['changelog'] = $changelog;
        }

        $digital = DigitalProduct::updateOrCreate(
            ['product_id' => $product->id],
            $payload
        );

        return new JsonResponse(['data' => [
            'file_path'       => $digital->file_path,
            'original'        => $digital->original_filename,
            'size'            => $digital->file_size,
            'download_limit'  => $digital->download_limit,
            'version'         => $digital->version,
        ]]);
    }
}
