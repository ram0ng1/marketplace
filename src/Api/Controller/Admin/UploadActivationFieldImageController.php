<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\ActivationField;

/**
 * POST /marketplace/admin/activation-field-image
 *
 * Query: ?field_id=
 * Body:  multipart, campo "file"
 *
 * Salva imagem em /assets/marketplace/activation/ e vincula como
 * instruction_image_path do ActivationField (manual visual do admin).
 */
class UploadActivationFieldImageController extends AbstractAdminController
{
    protected const MAX_BYTES = 5 * 1024 * 1024;
    protected const ALLOWED_EXTS  = ['png', 'gif', 'jpg', 'jpeg', 'webp'];
    protected const ALLOWED_MIMES = ['image/png', 'image/gif', 'image/jpeg', 'image/webp'];
    protected const SUBDIR = 'activation';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $fieldId = (int) ($request->getQueryParams()['field_id'] ?? 0);
        $field   = ActivationField::find($fieldId);
        if (! $field) throw new RouteNotFoundException();

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file  = $files['file'] ?? null;
        if (! $file || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        $clientName = $file->getClientFilename() ?? '';
        $ext = strtolower(pathinfo($clientName, PATHINFO_EXTENSION));
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime'], 422);
        }

        $filename = 'fld_'.$fieldId.'_'.bin2hex(random_bytes(6)).'.'.$ext;

        $disk = $this->filesystem->disk('marketplace-public');
        $disk->put(self::SUBDIR.'/'.$filename, $file->getStream());

        if ($field->instruction_image_path) {
            $oldKey = self::SUBDIR.'/'.basename($field->instruction_image_path);
            if ($disk->exists($oldKey)) {
                $disk->delete($oldKey);
            }
        }

        $field->instruction_image_path = $filename;
        $field->save();

        return new JsonResponse([
            'data' => [
                'field_id'               => $field->id,
                'instruction_image_path' => $filename,
                'instruction_image_url'  => '/assets/marketplace/activation/'.$filename,
            ],
        ]);
    }
}
