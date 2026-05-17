<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Job\ProcessUploadedZipJob;
use Ramon\Marketplace\Product;

class UploadDigitalFileController extends AbstractAdminController
{
    /** Per-file size cap. Covers theme packs with assets, well below OOM. */
    protected const MAX_BYTES = 512 * 1024 * 1024;

    /** Subdir dentro do disco privado. Mantém compat com `digital->file_path` (filename apenas). */
    protected const SUBDIR = 'digital';

    /** Extensions blocked outright — anything the web server might execute. */
    protected const BLOCKED_EXTS = [
        'php', 'php3', 'php4', 'php5', 'php7', 'php8', 'phtml', 'phar', 'pht',
        'htaccess', 'htpasswd', 'cgi', 'pl', 'py',
        'jsp', 'asp', 'aspx', 'sh', 'bat', 'cmd',
    ];

    /** MIME patterns blocked via `finfo`, catching renamed `.php` uploads. */
    protected const BLOCKED_MIME_PATTERNS = [
        '/php/', '/x-httpd/', '/x-cgi/', '/x-perl/', '/x-shellscript/',
    ];

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected LoggerInterface $logger,
        protected BusDispatcher $bus,
    ) {}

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
        if (! $file || $file->getError() !== UPLOAD_ERR_OK) {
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

        $body = (array) $request->getParsedBody();
        $limit = (int) ($body['download_limit'] ?? 5);
        $version = trim((string) ($body['version'] ?? ''));
        $changelog = (string) ($body['changelog'] ?? '');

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
                    return new JsonResponse([
                        'error' => 'mime_blocked',
                        'detected' => $detectedMime,
                    ], 422);
                }
            }
        }
        $mimeToStore = $detectedMime ?: 'application/octet-stream';

        $stored = 'dl_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;

        $disk = $this->filesystem->disk('marketplace-private');
        $disk->put(self::SUBDIR.'/'.$stored, $file->getStream());

        $storedSize = (int) ($disk->size(self::SUBDIR.'/'.$stored) ?: 0);
        $isZip = strtolower($ext) === 'zip';

        $payload = [
            'file_path'         => $stored,
            'original_filename' => $original,
            'file_size'         => $storedSize,
            'mime_type'         => $mimeToStore,
            'download_limit'    => max(0, $limit),
            'processing_status' => $isZip ? 'queued' : 'ready',
            'processing_error'  => null,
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

        if ($isZip) {
            $this->bus->dispatch(new ProcessUploadedZipJob(
                $digital->id,
                $disk->path(self::SUBDIR.'/'.$stored),
                true,
                $product->package_name ?: null,
                $product->isSaas(),
            ));
        }

        if ($version !== '' && $product->package_name) {
            DigitalVersion::updateOrCreate(
                ['product_id' => $product->id, 'version' => $version],
                [
                    'file_path'        => $stored,
                    'original_filename'=> $original,
                    'file_size'        => $storedSize,
                    'mime_type'        => $mimeToStore,
                    'changelog'        => $changelog ?: null,
                    'released_at'      => Carbon::now(),
                ]
            );
        }

        return new JsonResponse(['data' => [
            'file_path'         => $digital->file_path,
            'original'          => $digital->original_filename,
            'size'              => $digital->file_size,
            'download_limit'    => $digital->download_limit,
            'version'           => $digital->version,
            'processing_status' => $digital->processing_status,
        ]]);
    }
}
