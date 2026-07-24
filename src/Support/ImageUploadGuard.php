<?php

namespace Ramon\Marketplace\Support;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\UploadedFileInterface;

/**
 * Política de segurança única para uploads de IMAGEM (anexo de chat, etc.).
 *
 * Diferente do {@see FileUploadGuard} — que usa uma blocklist ampla para arquivos
 * digitais arbitrários (theme packs, ZIPs) — aqui a política é uma ALLOWLIST
 * estrita: só jpg/png/gif/webp passam, com teto de 5 MB. Centraliza a validação
 * que o {@see \Ramon\Marketplace\Api\Controller\SendMessageController} fazia
 * inline, para que qualquer controller que aceite imagem compartilhe a mesma
 * fonte — incluir/remover um tipo permitido passa a ser um só lugar.
 */
class ImageUploadGuard
{
    /** Teto por imagem (anexo de chat). */
    public const MAX_BYTES = 5 * 1024 * 1024;

    /** @var list<string> */
    public const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

    /** @var list<string> */
    public const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    /**
     * Valida a imagem enviada (tamanho, extensão permitida, MIME server-side via
     * finfo lendo os bytes reais). Mantém os mesmos códigos e estados de erro que
     * o SendMessageController usava inline, preservando o contrato da API do chat.
     *
     * @return JsonResponse resposta de erro pronta para retornar, ou
     *                      {@see ValidatedUpload} normalizado em caso de sucesso.
     */
    public function validate(?UploadedFileInterface $file): JsonResponse|ValidatedUpload
    {
        if ($file === null || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'upload_error'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max' => self::MAX_BYTES], 413);
        }

        $original = $file->getClientFilename() ?: 'image.jpg';
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension', 'ext' => $ext], 422);
        }

        $detectedMime = null;
        try {
            $stream = $file->getStream();
            $stream->rewind();
            $head = $stream->read(8192);
            $stream->rewind();
            $detectedMime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: null;
        } catch (\Throwable) {
            $detectedMime = null;
        }
        if (! is_string($detectedMime) || ! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime', 'detected' => $detectedMime], 422);
        }

        return new ValidatedUpload($file, $original, $ext, $detectedMime);
    }
}
