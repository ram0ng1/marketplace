<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\OrderActivation;

class UploadActivationImageController extends AbstractAdminController
{
    protected const SUBDIR = 'activation';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $activationId = (int) ($request->getQueryParams()['activation_id'] ?? 0);
        $fieldId      = (int) ($request->getQueryParams()['field_id'] ?? 0) ?: null;

        $activation = OrderActivation::find($activationId);
        if (! $activation) throw new RouteNotFoundException();

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file  = $files['file'] ?? null;
        if (! $file || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size > 5 * 1024 * 1024) {
            return new JsonResponse(['error' => 'file_too_large'], 422);
        }

        $clientName = $file->getClientFilename() ?? '';
        $ext = strtolower(pathinfo($clientName, PATHINFO_EXTENSION));
        if (! in_array($ext, ['png', 'gif', 'jpg', 'jpeg', 'webp'], true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mimeType = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        $allowed  = ['image/png', 'image/gif', 'image/jpeg', 'image/webp'];
        if (! in_array($mimeType, $allowed, true)) {
            return new JsonResponse(['error' => 'invalid_mime'], 422);
        }

        $filename = 'act_'.$activationId.'_f'.($fieldId ?? 0).'_'.bin2hex(random_bytes(6)).'.'.$ext;

        $disk = $this->filesystem->disk('marketplace-public');
        $disk->put(self::SUBDIR.'/'.$filename, $file->getStream());

        $value = $fieldId
            ? ActivationValue::where('activation_id', $activationId)
                ->where('field_id', $fieldId)
                ->first()
            : null;

        if (! $value) {
            $value = new ActivationValue([
                'activation_id' => $activationId,
                'field_id'      => $fieldId,
                'label'         => 'Imagem',
                'sort_order'    => 0,
            ]);
        }

        if ($value->image_path) {
            $oldKey = self::SUBDIR.'/'.basename($value->image_path);
            if ($disk->exists($oldKey)) {
                $disk->delete($oldKey);
            }
        }

        $value->image_path = $filename;
        $value->save();

        return new JsonResponse([
            'data' => [
                'value_id'   => $value->id,
                'image_path' => $filename,
                'image_url'  => '/assets/marketplace/activation/'.$filename,
            ],
        ]);
    }
}
