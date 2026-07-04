<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\GithubWebhookInstaller;

/**
 * Instala (ou reinstala/atualiza) o webhook no repositório do produto via API do
 * GitHub — o operador não precisa colar nada em Settings → Webhooks. Devolve 200
 * com o resultado (installed + action, ou installed:false + error) para a UI
 * mostrar o status sem tratar isso como erro HTTP.
 */
class InstallProductWebhookController extends AbstractAdminController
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

        return new JsonResponse(['data' => $this->installer->install($product)]);
    }
}
