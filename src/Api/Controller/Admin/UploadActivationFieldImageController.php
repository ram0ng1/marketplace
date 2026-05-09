<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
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

        // getSize() pode ser null em alguns wrappers PSR-7. Tratar null
        // como "tamanho desconhecido" e rejeitar para evitar bypass do
        // limite de DoS.
        $size = $file->getSize();
        if ($size === null || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        $clientName = $file->getClientFilename() ?? '';
        $ext = strtolower(pathinfo($clientName, PATHINFO_EXTENSION));
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        // Lê só os primeiros 8KB do stream pra detectar MIME real (magic
        // numbers). Evita: (1) gravar em /tmp depois rename — race condition;
        // (2) carregar arquivo inteiro em memória; (3) bypass via .php
        // renomeado pra .png.
        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime'], 422);
        }

        $destDir = public_path('assets/marketplace/activation');
        if (! is_dir($destDir)) {
            mkdir($destDir, 0755, true);
        }

        // Filename gerado server-side com random — sem componentes do client.
        $filename = 'fld_' . $fieldId . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $file->moveTo($destDir . '/' . $filename);

        // Remove imagem anterior. basename() defende contra path injection
        // mesmo o path tendo sido gravado por nós (defense in depth).
        if ($field->instruction_image_path) {
            $oldPath = $destDir . '/' . basename($field->instruction_image_path);
            if (is_file($oldPath)) @unlink($oldPath);
        }

        $field->instruction_image_path = $filename;
        $field->save();

        return new JsonResponse([
            'data' => [
                'field_id'               => $field->id,
                'instruction_image_path' => $filename,
                'instruction_image_url'  => '/assets/marketplace/activation/' . $filename,
            ],
        ]);
    }
}
