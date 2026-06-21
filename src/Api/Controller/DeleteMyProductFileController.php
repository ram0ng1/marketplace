<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Contracts\Filesystem\Filesystem;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Remove o arquivo digital do produto do PRÓPRIO vendedor (espelha o
 * Admin\DeleteDigitalFileController), gated por posse via SellerGate. Apaga o
 * arquivo no disco privado com basename guard e remove o registro DigitalProduct.
 */
class DeleteMyProductFileController implements RequestHandlerInterface
{
    protected const SUBDIR = 'digital';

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
        $product = Product::with('digital')->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->gate->ownsProduct($actor, $product)) {
            throw new PermissionDeniedException();
        }

        $digital = $product->digital()->first();
        if ($digital !== null) {
            $fp = $digital->getAttribute('file_path');
            $this->safeDelete($this->filesystem->disk('marketplace-private'), is_string($fp) ? $fp : null);
            $digital->delete();
        }

        return new JsonResponse(['data' => ['has_file' => false]]);
    }

    protected function safeDelete(Filesystem $disk, ?string $filename): void
    {
        if (! is_string($filename) || $filename === '') {
            return;
        }
        if (str_contains($filename, "\0") || str_contains($filename, '://')) {
            return;
        }
        $bn = basename($filename);
        if ($bn === '' || str_starts_with($bn, '.') || $bn !== $filename) {
            return;
        }
        $key = self::SUBDIR.'/'.$bn;
        if ($disk->exists($key)) {
            $disk->delete($key);
        }
    }
}
