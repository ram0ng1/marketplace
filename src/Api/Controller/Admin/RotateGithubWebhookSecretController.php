<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Rotaciona o segredo do webhook do GitHub: gera um novo e o devolve para o
 * admin recolar em Settings → Webhooks de cada repositório. Depois de rotacionar,
 * os webhooks configurados com o segredo antigo passam a falhar a validação HMAC
 * até serem atualizados (é o efeito desejado ao suspeitar de vazamento).
 */
class RotateGithubWebhookSecretController extends AbstractAdminController
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $secret = bin2hex(random_bytes(20));
        $this->settings->set('marketplace.github_webhook_secret', $secret);

        return new JsonResponse(['data' => ['webhook_secret' => $secret]]);
    }
}
