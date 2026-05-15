<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Ramon\Marketplace\Product;

/**
 * POST   /marketplace/admin/products/{id}/screenshots   body: file (multipart) → adiciona uma screenshot
 * DELETE /marketplace/admin/products/{id}/screenshots   body: filename           → remove a screenshot
 *
 * Múltiplas imagens gerenciadas em `products.screenshots` (JSON array de filenames).
 */
class ProductScreenshotsController extends AbstractAdminController
{
    public const MAX_SCREENSHOTS = 20;
    protected const MAX_BYTES     = 5 * 1024 * 1024;
    protected const ALLOWED_EXTS  = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        $method = strtoupper($request->getMethod());
        return match ($method) {
            'POST'   => $this->add($request, $product),
            'DELETE' => $this->remove($request, $product),
            default  => new JsonResponse(['error' => 'method_not_allowed'], 405),
        };
    }

    protected function add(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $existing = is_array($product->screenshots) ? $product->screenshots : [];
        if (count($existing) >= self::MAX_SCREENSHOTS) {
            return new JsonResponse(['error' => 'max_reached', 'max' => self::MAX_SCREENSHOTS], 422);
        }

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        if (! $file) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }
        if ($file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'upload_failed', 'code' => $file->getError()], 422);
        }

        // Pipeline simétrico ao dos demais admin image controllers (F-008):
        // size + extension + MIME real via finfo. Sem essa validação,
        // admin pode salvar polyglot PNG-XSS / arquivo arbitrário com
        // extensão de imagem; com X-Content-Type-Options ausente no
        // static file server, o browser pode fazer sniff e executar.
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        $ext = strtolower(pathinfo((string) $file->getClientFilename(), PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension'], 422);
        }

        // MIME real (anti polyglot / extensão renomeada).
        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return new JsonResponse(['error' => 'invalid_mime', 'detected' => $mime], 422);
        }

        $dir = $this->paths->public . '/assets/marketplace';
        if (! is_dir($dir)) mkdir($dir, 0755, true);

        $filename = 'screen_' . $product->id . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $file->moveTo($dir . '/' . $filename);
        @chmod($dir . '/' . $filename, 0644);

        $existing[] = $filename;
        $product->screenshots = array_values($existing);
        $product->save();

        return new JsonResponse(['data' => [
            'filename'    => $filename,
            'url'         => '/assets/marketplace/' . $filename,
            'screenshots' => $product->screenshots,
        ]]);
    }

    protected function remove(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $body = (array) $request->getParsedBody();
        $filename = trim((string) ($body['filename'] ?? ''));
        if ($filename === '') {
            return new JsonResponse(['error' => 'missing_filename'], 422);
        }

        // Allowlist estrita do filename (formato server-generated `screen_<id>_<hex>.<ext>`).
        // basename() já elimina dir traversal, mas o pattern bloqueia também
        // null byte / stream wrapper / nomes Windows reservados / leading dot.
        if (! preg_match('/\A[A-Za-z0-9._\-]{1,200}\z/', $filename)
            || str_starts_with($filename, '.')
            || basename($filename) !== $filename) {
            return new JsonResponse(['error' => 'invalid_filename'], 422);
        }

        $current = is_array($product->screenshots) ? $product->screenshots : [];
        if (! in_array($filename, $current, true)) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        // Defense-in-depth: realpath + prefix check antes do unlink (§13.4).
        // Cobre o caso (improvável mas defensável) de o `screenshots` JSON
        // ter sido manualmente editado pra incluir um nome que escape.
        $base = realpath($this->paths->public . '/assets/marketplace');
        if ($base !== false) {
            $target = realpath($base . DIRECTORY_SEPARATOR . $filename);
            if ($target !== false
                && str_starts_with($target . DIRECTORY_SEPARATOR, $base . DIRECTORY_SEPARATOR)) {
                @unlink($target);
            }
        }
        $product->screenshots = array_values(array_filter($current, fn ($f) => $f !== $filename));
        $product->save();

        return new JsonResponse(['data' => ['screenshots' => $product->screenshots]]);
    }
}
