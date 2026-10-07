<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Bundle;
use Ramon\Marketplace\Service\Image\ProductImageVariants;

class UploadBundleImageController extends AbstractAdminController
{
    protected const MAX_BYTES     = 5 * 1024 * 1024;
    protected const ALLOWED_EXTS  = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected ProductImageVariants $variants,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $bundle = Bundle::find($id);
        if (! $bundle) throw new RouteNotFoundException();

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file) return new JsonResponse(['error' => 'no_file'], 422);

        if ($file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'upload_failed', 'code' => $file->getError()], 422);
        }
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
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

        $filename = 'bundle_'.$bundle->id.'_'.bin2hex(random_bytes(4)).'.'.$ext;

        $disk = $this->filesystem->disk('marketplace-public');
        $disk->put($filename, $file->getStream());
        $this->variants->generate($filename);

        $bundle->image = $filename;
        $bundle->save();

        return new JsonResponse(['data' => ['image' => $filename, 'url' => '/assets/marketplace/'.$filename]]);
    }
}
