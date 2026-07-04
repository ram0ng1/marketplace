<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\GithubWebhookInstaller;

/**
 * Rotaciona o segredo do webhook de UM produto e, se o hook já foi instalado no
 * GitHub, atualiza-o no repositório com o novo segredo — o operador não precisa
 * reconfigurar nada. Isolado aos demais produtos/repos.
 */
class RotateProductWebhookController extends AbstractAdminController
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

        $secret = bin2hex(random_bytes(20));
        $product->setAttribute('github_webhook_secret', $secret);
        $product->save();

        // Já instalado → propaga o novo segredo para o hook no GitHub.
        $installed = false;
        if ($this->installer->isInstalled($product)) {
            $installed = $this->installer->install($product)['installed'];
        }

        return new JsonResponse(['data' => ['secret' => $secret, 'installed' => $installed]]);
    }
}
