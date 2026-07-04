<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\GithubWebhookInstaller;

/**
 * Config do webhook do GitHub de UM produto composer: segredo próprio
 * (auto-provisionado), Payload URL e se o webhook já está instalado no repo via
 * API. Cada repositório é assinado com um segredo separado.
 */
class ShowProductWebhookController extends AbstractAdminController
{
    public function __construct(
        protected GithubWebhookInstaller $installer,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::query()->find($id);
        if ($product === null) {
            throw new RouteNotFoundException();
        }

        return new JsonResponse(['data' => [
            'secret'      => $this->installer->ensureSecret($product),
            'payload_url' => $this->installer->payloadUrl(),
            'installed'   => $this->installer->isInstalled($product),
        ]]);
    }
}
