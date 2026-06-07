<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Bus\Dispatcher as BusDispatcher;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Job\SyncGithubReleasesJob;
use Ramon\Marketplace\Product;

/**
 * Dispara a importação de releases do GitHub para um produto Composer.
 * O trabalho roda em fila (download + pipeline de ZIP podem demorar),
 * então responde 202 indicando que foi enfileirado.
 */
class ImportGithubReleasesController extends AbstractAdminController
{
    public function __construct(
        protected BusDispatcher $bus,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        if (! $product->isComposer()) {
            return new JsonResponse(['error' => 'not_composer'], 422);
        }
        if (empty($product->github_repo)) {
            return new JsonResponse(['error' => 'no_repo'], 422);
        }

        $body = (array) $request->getParsedBody();
        $force = filter_var($body['force'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $this->bus->dispatch(new SyncGithubReleasesJob((int) $product->id, $force));

        return new JsonResponse(['data' => ['queued' => true]], 202);
    }
}
