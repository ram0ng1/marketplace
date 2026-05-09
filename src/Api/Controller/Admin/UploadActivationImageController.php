<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\ActivationValue;
use Ramon\Marketplace\OrderActivation;

/**
 * POST /marketplace/admin/activation/upload-image
 *
 * Query: ?activation_id=&field_id=
 * Body: multipart, campo "file"
 *
 * Salva a imagem em /assets/marketplace/activation/ e vincula ao
 * ActivationValue correspondente (cria o registro se ainda não existir).
 */
class UploadActivationImageController extends AbstractAdminController
{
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

        // getSize() pode ser null em alguns wrappers PSR-7. Trata null
        // como "tamanho desconhecido" e rejeita pra evitar bypass do limite.
        $size = $file->getSize();
        if ($size === null || $size > 5 * 1024 * 1024) {
            return new JsonResponse(['error' => 'file_too_large'], 422);
        }

        $clientName = $file->getClientFilename() ?? '';
        $ext = strtolower(pathinfo($clientName, PATHINFO_EXTENSION));
        if (! in_array($ext, ['png', 'gif', 'jpg', 'jpeg', 'webp'], true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        // MIME real via head do stream (8KB) — sem tempfile, sem race.
        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mimeType = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        $allowed  = ['image/png', 'image/gif', 'image/jpeg', 'image/webp'];
        if (! in_array($mimeType, $allowed, true)) {
            return new JsonResponse(['error' => 'invalid_mime'], 422);
        }

        $destDir = public_path('assets/marketplace/activation');
        if (! is_dir($destDir)) {
            mkdir($destDir, 0755, true);
        }

        $filename = 'act_' . $activationId . '_f' . ($fieldId ?? 0) . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $file->moveTo($destDir . '/' . $filename);

        // Upsert no ActivationValue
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

        // Remove imagem anterior se existir
        if ($value->image_path) {
            $oldPath = public_path('assets/marketplace/activation/' . basename($value->image_path));
            if (file_exists($oldPath)) @unlink($oldPath);
        }

        $value->image_path = $filename;
        $value->save();

        return new JsonResponse([
            'data' => [
                'value_id'   => $value->id,
                'image_path' => $filename,
                'image_url'  => '/assets/marketplace/activation/' . $filename,
            ],
        ]);
    }
}
