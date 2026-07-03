<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

class GithubStatusController extends AbstractAdminController
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected SettingsRepositoryInterface $settings,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        return new JsonResponse(['data' => [
            'configured'     => $this->oauth->isConfigured(),
            'connected'      => $this->oauth->token() !== '',
            'login'          => $this->oauth->connectedLogin() ?: null,
            'webhook_secret' => $this->webhookSecret(),
        ]]);
    }

    /**
     * Segredo do webhook do GitHub, auto-provisionado na primeira leitura do
     * admin (só admin chega aqui). Assim o operador já vê a URL + segredo prontos
     * para colar em Settings → Webhooks do repositório, sem passo manual.
     */
    protected function webhookSecret(): string
    {
        $secret = (string) $this->settings->get('marketplace.github_webhook_secret', '');
        if ($secret === '') {
            $secret = bin2hex(random_bytes(20));
            $this->settings->set('marketplace.github_webhook_secret', $secret);
        }

        return $secret;
    }
}
