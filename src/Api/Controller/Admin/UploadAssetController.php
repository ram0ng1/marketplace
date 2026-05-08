<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Product;

/**
 * Admin envia 1+ arquivos pro pool unique_per_buyer de um produto. Aceita
 * `files[]` (multipart). Cada arquivo vira 1 DigitalAsset disponível.
 */
class UploadAssetController extends AbstractAdminController
{
    public function __construct(
        protected Paths $paths,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        $files = $request->getUploadedFiles();
        $list = [];
        if (isset($files['files'])) {
            $list = is_array($files['files']) ? $files['files'] : [$files['files']];
        } elseif (isset($files['file'])) {
            $list = [$files['file']];
        }
        if (empty($list)) {
            return new JsonResponse(['error' => 'no_files'], 422);
        }

        $dir = $this->paths->storage . '/marketplace/digital-assets';
        if (! is_dir($dir)) mkdir($dir, 0775, true);

        $created = 0;
        $errors = [];
        foreach ($list as $file) {
            if (! $file instanceof UploadedFileInterface) continue;
            if ($file->getError() !== UPLOAD_ERR_OK) {
                $errors[] = ['filename' => $file->getClientFilename(), 'code' => $file->getError()];
                continue;
            }
            $original = $file->getClientFilename() ?: 'asset.bin';
            $ext = pathinfo($original, PATHINFO_EXTENSION) ?: 'bin';
            $stored = 'a_' . $product->id . '_' . bin2hex(random_bytes(8)) . '.' . strtolower($ext);

            // Detecta MIME REAL via magic bytes — o `getClientMediaType()` vem
            // do header do cliente e é forjável (.php renomeado pra .zip com
            // Content-Type: application/zip). DownloadAssetController reusa
            // esse MIME no Content-Type, então MIME mentiroso pode virar RCE
            // em servidor mal configurado.
            $detectedMime = null;
            try {
                $stream = $file->getStream();
                $stream->rewind();
                $head = $stream->read(8192);
                $stream->rewind();
                $detectedMime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: null;
            } catch (\Throwable) {
                $detectedMime = null;
            }

            try {
                $file->moveTo($dir . '/' . $stored);
            } catch (\Throwable $e) {
                // Não vaza paths/permissões pro cliente. Só log.
                $this->logger->warning('[marketplace] asset upload moveTo failed: ' . $e->getMessage());
                $errors[] = ['filename' => $original, 'error' => 'move_failed'];
                continue;
            }
            DigitalAsset::create([
                'product_id' => $product->id,
                'filename'   => $original,
                'path'       => $stored,
                'file_size'  => (int) filesize($dir . '/' . $stored),
                'mime_type'  => $detectedMime ?: 'application/octet-stream',
            ]);
            $created++;
        }

        // Liga o flag no produto se ainda não estiver — pois o admin só
        // sobe arquivos pro pool quando quer esse comportamento.
        if ($created > 0 && ! $product->unique_per_buyer) {
            $product->unique_per_buyer = true;
            $product->save();
        }

        return new JsonResponse(['data' => [
            'uploaded'  => $created,
            'errors'    => $errors,
            'available' => $product->availableAssetsCount(),
        ]]);
    }
}
