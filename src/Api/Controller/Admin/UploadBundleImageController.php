<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Bundle;

class UploadBundleImageController extends AbstractAdminController
{
    protected const MAX_BYTES     = 5 * 1024 * 1024;
    protected const ALLOWED_EXTS  = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(protected Paths $paths) {}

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
        // PSR-7 permite size null (transfer chunked sem Content-Length).
        // Sem o null-check, `null > MAX_BYTES` é false e o cap é bypassado
        // (F-007). Os sibling controllers (UploadProductImageController,
        // UploadActivationImageController) já fazem essa checagem — mantém
        // o pipeline simétrico.
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        $ext = strtolower(pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        // Valida MIME real (bloqueia .php renomeado pra .jpg).
        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime', 'detected' => $mime], 422);
        }

        $dir = $this->paths->public . '/assets/marketplace';
        if (! is_dir($dir)) mkdir($dir, 0775, true);
        $filename = 'bundle_' . $bundle->id . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $file->moveTo($dir . '/' . $filename);

        $bundle->image = $filename;
        $bundle->save();

        return new JsonResponse(['data' => ['image' => $filename, 'url' => '/assets/marketplace/' . $filename]]);
    }
}
