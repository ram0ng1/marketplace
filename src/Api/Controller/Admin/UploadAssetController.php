<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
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
    /** Cap por arquivo individual. 100MB cobre 99% dos assets (códigos,
     * PDFs, áudios curtos). Acima disso usar storage externo. */
    protected const MAX_BYTES_PER_FILE = 100 * 1024 * 1024;

    /** Cap agregado por request — evita um POST com 50 arquivos OOMar o worker. */
    protected const MAX_BYTES_TOTAL = 500 * 1024 * 1024;

    /** Máximo de arquivos por request. */
    protected const MAX_FILES = 50;

    /** Subdir dentro do disco privado. DB guarda só o filename. */
    protected const SUBDIR = 'digital-assets';

    /** MIMEs que o DownloadAssetController.sanitizeMime aceita refletir como
     * Content-Type. Tudo fora vira octet-stream — preserva safety mesmo
     * com finfo retornando algo exótico. */
    protected const SAFE_MIMES = [
        'application/pdf', 'application/zip', 'application/x-zip-compressed',
        'application/octet-stream', 'application/json', 'application/xml',
        'image/png', 'image/jpeg', 'image/webp', 'image/gif',
        'text/plain', 'text/csv',
        'audio/mpeg', 'audio/wav', 'audio/ogg',
        'video/mp4', 'video/webm',
    ];

    public function __construct(
        protected FilesystemFactory $filesystem,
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
        if (count($list) > self::MAX_FILES) {
            return new JsonResponse(['error' => 'too_many_files', 'max' => self::MAX_FILES], 422);
        }

        $totalBytes = 0;
        foreach ($list as $f) {
            if ($f instanceof UploadedFileInterface) {
                $sz = $f->getSize();
                if ($sz !== null && $sz > 0) $totalBytes += $sz;
            }
        }
        if ($totalBytes > self::MAX_BYTES_TOTAL) {
            return new JsonResponse(['error' => 'total_too_large', 'max' => self::MAX_BYTES_TOTAL], 413);
        }

        $disk = $this->filesystem->disk('marketplace-private');

        $created = 0;
        $errors = [];
        foreach ($list as $file) {
            if (! $file instanceof UploadedFileInterface) continue;
            if ($file->getError() !== UPLOAD_ERR_OK) {
                $errors[] = ['filename' => $file->getClientFilename(), 'code' => $file->getError()];
                continue;
            }

            $size = $file->getSize();
            if ($size === null || $size <= 0 || $size > self::MAX_BYTES_PER_FILE) {
                $errors[] = ['filename' => $file->getClientFilename(), 'error' => 'file_too_large'];
                continue;
            }

            $original = $file->getClientFilename() ?: 'asset.bin';
            $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'bin');
            if (! preg_match('/\A[a-z0-9]{1,10}\z/', $ext)) {
                $errors[] = ['filename' => $original, 'error' => 'bad_extension'];
                continue;
            }
            $stored = 'a_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;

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
            $mimeToStore = ($detectedMime !== null
                && in_array(strtolower($detectedMime), self::SAFE_MIMES, true))
                ? strtolower($detectedMime)
                : 'application/octet-stream';

            try {
                $disk->put(self::SUBDIR.'/'.$stored, $file->getStream());
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] asset upload write failed: '.$e->getMessage());
                $errors[] = ['filename' => $original, 'error' => 'move_failed'];
                continue;
            }

            $storedSize = (int) ($disk->size(self::SUBDIR.'/'.$stored) ?: 0);

            DigitalAsset::create([
                'product_id' => $product->id,
                'filename'   => $original,
                'path'       => $stored,
                'file_size'  => $storedSize,
                'mime_type'  => $mimeToStore,
            ]);
            $created++;
        }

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
