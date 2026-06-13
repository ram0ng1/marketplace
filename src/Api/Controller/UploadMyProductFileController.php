<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Upload do arquivo digital de um produto do próprio vendedor. Espelha a
 * validação do UploadDigitalFileController (tamanho, extensão bloqueada, MIME
 * server-side via finfo, disco privado), mas NÃO dispara o processamento de
 * ZIP/license-stub — resellers vendem arquivos genéricos (PDF/epub/ZIP), não
 * extensões licenciadas. Gated ao dono pelo SellerGate.
 */
class UploadMyProductFileController implements RequestHandlerInterface
{
    protected const MAX_BYTES = 512 * 1024 * 1024;
    protected const SUBDIR = 'digital';

    protected const BLOCKED_EXTS = [
        'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'pht',
        'htaccess', 'htpasswd', 'cgi', 'pl', 'py',
        'jsp', 'asp', 'aspx', 'sh', 'bat', 'cmd',
    ];

    protected const BLOCKED_MIME_PATTERNS = [
        '/php/', '/x-httpd/', '/x-cgi/', '/x-perl/', '/x-shellscript/',
    ];

    public function __construct(
        protected SellerGate $gate,
        protected FilesystemFactory $filesystem,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $product)) {
            throw new PermissionDeniedException();
        }
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        if ($file === null || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max' => self::MAX_BYTES], 413);
        }

        $original = $file->getClientFilename() ?: 'file.bin';
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'bin');
        if (! preg_match('/\A[a-z0-9]{1,10}\z/', $ext)) {
            return new JsonResponse(['error' => 'invalid_extension', 'ext' => $ext], 422);
        }
        if (in_array($ext, self::BLOCKED_EXTS, true)) {
            return new JsonResponse(['error' => 'extension_blocked', 'ext' => $ext], 422);
        }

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
        if (is_string($detectedMime)) {
            $mimeLower = strtolower($detectedMime);
            foreach (self::BLOCKED_MIME_PATTERNS as $p) {
                if (preg_match($p, $mimeLower)) {
                    return new JsonResponse(['error' => 'mime_blocked', 'detected' => $detectedMime], 422);
                }
            }
        }
        $mimeToStore = $detectedMime ?: 'application/octet-stream';

        $stored = 'dl_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;
        $disk = $this->filesystem->disk('marketplace-private');
        $disk->put(self::SUBDIR.'/'.$stored, $file->getStream());
        $storedSize = (int) ($disk->size(self::SUBDIR.'/'.$stored) ?: 0);

        $digital = DigitalProduct::query()->updateOrCreate(
            ['product_id' => $product->id],
            [
                'file_path'         => $stored,
                'original_filename' => $original,
                'file_size'         => $storedSize,
                'mime_type'         => $mimeToStore,
                'download_limit'    => 5,
                'processing_status' => 'ready',
                'processing_error'  => null,
            ]
        );

        return new JsonResponse(['data' => [
            'has_file'          => true,
            'original_filename' => $digital->original_filename,
            'file_size'         => (int) $digital->file_size,
        ]]);
    }
}
