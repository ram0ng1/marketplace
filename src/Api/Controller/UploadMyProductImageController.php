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
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Image\ProductImageVariants;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Upload da imagem (capa) de um produto do próprio vendedor. Mesma validação do
 * UploadProductImageController do admin — extensão allowlist, MIME real via
 * finfo, tamanho máximo, nome de arquivo gerado no servidor, disco público.
 * Gated ao dono pelo SellerGate. NÃO aceitamos URL de imagem (conteúdo remoto
 * pode ser comprometido/malicioso): a imagem é sempre um upload validado.
 */
class UploadMyProductImageController implements RequestHandlerInterface
{
    protected const MAX_BYTES = 5 * 1024 * 1024;

    protected const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(
        protected SellerGate $gate,
        protected FilesystemFactory $filesystem,
        protected ProductImageVariants $variants,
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

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        if ($file === null || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 413);
        }

        $ext = strtolower(pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime', 'detected' => $mime], 422);
        }

        $filename = 'prod_'.$product->id.'_'.bin2hex(random_bytes(4)).'.'.$ext;
        $disk = $this->filesystem->disk('marketplace-public');
        $disk->put($filename, $file->getStream());
        $this->variants->generate($filename);

        $product->image = $filename;
        $product->save();

        return new JsonResponse(['data' => ['image' => $filename, 'url' => '/assets/marketplace/'.$filename]]);
    }
}
