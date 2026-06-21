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
use Ramon\Marketplace\Support\FileUploadGuard;

/**
 * Upload do arquivo digital de um produto do próprio vendedor. Espelha a
 * validação do UploadDigitalFileController (tamanho, extensão bloqueada, MIME
 * server-side via finfo, disco privado), mas NÃO dispara o processamento de
 * ZIP/license-stub — resellers vendem arquivos genéricos (PDF/epub/ZIP), não
 * extensões licenciadas. Gated ao dono pelo SellerGate.
 */
class UploadMyProductFileController implements RequestHandlerInterface
{
    protected const SUBDIR = 'digital';

    public function __construct(
        protected SellerGate $gate,
        protected FilesystemFactory $filesystem,
        protected FileUploadGuard $uploadGuard,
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
        $check = $this->uploadGuard->validate($file);
        if ($check instanceof JsonResponse) {
            return $check;
        }

        $original = $check->originalFilename;
        $ext = $check->ext;
        $mimeToStore = $check->mimeType;

        $stored = 'dl_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;
        $disk = $this->filesystem->disk('marketplace-private');
        $disk->put(self::SUBDIR.'/'.$stored, $check->file->getStream());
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
