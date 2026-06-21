<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\GitHubOAuth;

/**
 * Estado da conexão GitHub do vendedor logado: se a app OAuth está configurada
 * (admin), se o vendedor já conectou, e qual o login. Não expõe o token.
 */
class SellerGithubStatusController implements RequestHandlerInterface
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        $seller = Seller::forUser($actor);

        return new JsonResponse(['data' => [
            'composer_enabled' => (bool) $this->settings->get('marketplace.composer_enabled', '1'),
            'configured'       => $this->oauth->isConfigured(),
            'connected'        => $seller !== null && (string) $seller->github_token !== '',
            'login'            => $seller?->github_login ?: '',
        ]]);
    }
}
