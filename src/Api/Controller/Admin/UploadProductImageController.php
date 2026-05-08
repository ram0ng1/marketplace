<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Product;

class UploadProductImageController extends AbstractAdminController
{
    /** Tamanho máximo aceito: 5 MB. Imagens de produto não devem ser maiores. */
    protected const MAX_BYTES = 5 * 1024 * 1024;

    /** Whitelist de extensões permitidas. */
    protected const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

    /** MIME types reais correspondentes — validados via finfo. */
    protected const ALLOWED_MIMES = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    ];

    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        // Erro do upload no nível PSR-7 (>upload_max_filesize, etc.)
        if ($file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'upload_failed', 'code' => $file->getError()], 422);
        }

        // Tamanho máximo (defesa contra DoS via upload gigante). PSR-7
        // permite getSize() retornar null em wrappers (chunked / streaming),
        // o que faria `null > MAX_BYTES` virar `false` e bypass do limite.
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        // Extensão por nome do arquivo (apenas pra escolher onde salvar).
        $ext = strtolower(pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        // Valida MIME REAL do arquivo (não confia no client-sent type) — bloqueia
        // alguém renomeando .php pra .jpg. Lê primeiros bytes via finfo.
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

        // Filename gerado server-side com random — sem componentes do client.
        $filename = 'prod_' . $product->id . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $file->moveTo($dir . '/' . $filename);

        $product->image = $filename;
        $product->save();

        return new JsonResponse(['data' => ['image' => $filename, 'url' => '/assets/marketplace/' . $filename]]);
    }
}
