<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Galeria de screenshots do produto do PRÓPRIO vendedor. Espelha o
 * Admin\ProductScreenshotsController (upload validado: ext + MIME via finfo,
 * ≤5 MB, nome gerado no servidor, disco público), gated por posse via
 * SellerGate. POST adiciona uma; DELETE remove por filename.
 */
class MyProductScreenshotsController implements RequestHandlerInterface
{
    public const MAX_SCREENSHOTS = 12;
    protected const MAX_BYTES     = 5 * 1024 * 1024;
    protected const ALLOWED_EXTS  = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(
        protected SellerGate $gate,
        protected FilesystemFactory $filesystem,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $product)) {
            throw new PermissionDeniedException();
        }

        return strtoupper($request->getMethod()) === 'DELETE'
            ? $this->remove($request, $product)
            : $this->add($request, $product);
    }

    /** @return list<string> */
    protected function currentList(Product $product): array
    {
        $v = $product->getAttribute('screenshots');

        return is_array($v) ? array_values($v) : [];
    }

    protected function add(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $existing = $this->currentList($product);
        if (count($existing) >= self::MAX_SCREENSHOTS) {
            return new JsonResponse(['error' => 'max_reached', 'max' => self::MAX_SCREENSHOTS], 422);
        }

        /** @var UploadedFileInterface|null $file */
        $file = $request->getUploadedFiles()['file'] ?? null;
        if ($file === null || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max_bytes' => self::MAX_BYTES], 422);
        }

        $ext = strtolower(pathinfo((string) $file->getClientFilename(), PATHINFO_EXTENSION) ?: 'jpg');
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

        $filename = 'screen_'.$product->id.'_'.bin2hex(random_bytes(8)).'.'.$ext;
        $this->filesystem->disk('marketplace-public')->put($filename, $file->getStream());

        $existing[] = $filename;
        $product->setAttribute('screenshots', array_values($existing));
        $product->save();

        return new JsonResponse(['data' => [
            'filename'    => $filename,
            'url'         => '/assets/marketplace/'.$filename,
            'screenshots' => array_values($existing),
        ]]);
    }

    protected function remove(ServerRequestInterface $request, Product $product): JsonResponse
    {
        $filename = trim((string) (((array) $request->getParsedBody())['filename'] ?? ''));
        if ($filename === ''
            || ! preg_match('/\A[A-Za-z0-9._\-]{1,200}\z/', $filename)
            || str_starts_with($filename, '.')
            || basename($filename) !== $filename) {
            return new JsonResponse(['error' => 'invalid_filename'], 422);
        }

        $current = $this->currentList($product);
        if (! in_array($filename, $current, true)) {
            return new JsonResponse(['error' => 'not_found'], 404);
        }

        $disk = $this->filesystem->disk('marketplace-public');
        if ($disk->exists($filename)) {
            $disk->delete($filename);
        }

        $new = array_values(array_filter($current, fn ($f) => $f !== $filename));
        $product->setAttribute('screenshots', $new);
        $product->save();

        return new JsonResponse(['data' => ['screenshots' => $new]]);
    }
}
