<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\SellerGate;

/**
 * Remove um produto do próprio vendedor e o arquivo digital associado.
 */
class DeleteMyProductController implements RequestHandlerInterface
{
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

        $digital = DigitalProduct::query()->where('product_id', (int) $product->id)->first();
        if ($digital !== null) {
            if (! empty($digital->file_path)) {
                try {
                    $this->filesystem->disk('marketplace-private')->delete('digital/'.basename((string) $digital->file_path));
                } catch (\Throwable) {
                }
            }
            $digital->delete();
        }
        $product->delete();

        return new EmptyResponse(204);
    }
}
