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
use Ramon\Marketplace\Support\FileUploadGuard;

class UploadDigitalFileController extends AbstractAdminController
{
    /** Subdir dentro do disco privado. Mantém compat com `digital->file_path` (filename apenas). */
    protected const SUBDIR = 'digital';

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected LoggerInterface $logger,
        protected BusDispatcher $bus,
        protected FileUploadGuard $uploadGuard,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        $check = $this->uploadGuard->validate($file);
        if ($check instanceof JsonResponse) {
            return $check;
        }

        $original = $check->originalFilename;
        $ext = $check->ext;
        $mimeToStore = $check->mimeType;

        $body = (array) $request->getParsedBody();
        $limit = (int) ($body['download_limit'] ?? 5);
        $version = trim((string) ($body['version'] ?? ''));
        $changelog = (string) ($body['changelog'] ?? '');

        $stored = 'dl_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;

        $disk = $this->filesystem->disk('marketplace-private');
        $disk->put(self::SUBDIR.'/'.$stored, $check->file->getStream());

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
                self::SUBDIR.'/'.$stored,
                $product->shouldEncryptPackage(),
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
