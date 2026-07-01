<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;

/**
 * Upload do logo (ícone) da própria loja do vendedor. Aceita apenas rasters
 * (PNG, JPEG, WEBP), até 3 MB. SVG NÃO é aceito: como o arquivo é gravado no
 * disco público e servido estaticamente como image/svg+xml (sem nosniff/CSP),
 * um SVG hostil resultaria em XSS stored same-origin — por isso raster apenas.
 * Validação espelha a de imagem de produto: allowlist de extensão e MIME real
 * via finfo (raster) para TODO upload. Nome gerado no servidor, disco público.
 * NUNCA aceita URL remota (só upload validado).
 */
class UploadMyStoreLogoController implements RequestHandlerInterface
{
    protected const MAX_BYTES = 3 * 1024 * 1024;

    protected const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'webp'];

    protected const RASTER_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

    public function __construct(
        protected FilesystemFactory $filesystem,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::query()->where('user_id', (int) $actor->id)->first();
        if ($seller === null) {
            throw new RouteNotFoundException();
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

        $ext = strtolower(pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: '');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $stream = $file->getStream();
        $stream->rewind();

        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::RASTER_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime', 'detected' => $mime], 422);
        }
        $contents = $stream->getContents();

        $filename = 'store_'.$seller->id.'_'.bin2hex(random_bytes(4)).'.'.$ext;
        $disk = $this->filesystem->disk('marketplace-public');
        $disk->put($filename, $contents);

        $seller->logo = $filename;
        $seller->save();

        return new JsonResponse(['data' => ['logo' => $filename, 'url' => '/assets/marketplace/'.$filename]]);
    }
}
