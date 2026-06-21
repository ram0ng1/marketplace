<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\GitHubOAuth;

/**
 * Gera a URL de autorização do GitHub para o VENDEDOR logado conectar a própria
 * conta (OAuth por-vendedor; espelha o StripeConnectAuthorizeController). O
 * `state` anti-CSRF (TTL 600s) liga o fluxo ao id do ator. A app OAuth do
 * GitHub é a mesma configurada pelo admin (client id/secret), mas o token
 * resultante é guardado cifrado na linha do vendedor.
 */
class SellerGithubAuthorizeController implements RequestHandlerInterface
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected CacheRepository $cache,
        protected Config $config,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        if (! (bool) $this->settings->get('marketplace.composer_enabled', '1')) {
            return new JsonResponse(['error' => 'composer_disabled'], 403);
        }
        if (Seller::forUser($actor) === null) {
            return new JsonResponse(['error' => 'no_store'], 422);
        }
        if (! $this->oauth->isConfigured()) {
            return new JsonResponse(['error' => 'not_configured'], 422);
        }

        $state = bin2hex(random_bytes(16));
        $this->cache->put('mp.sgh.oauth.'.$state, (string) $actor->id, 600);

        $redirectUri = rtrim((string) $this->config->url(), '/').'/api/marketplace/seller-github/callback';

        return new JsonResponse(['data' => ['url' => $this->oauth->authorizeUrl($state, $redirectUri)]]);
    }
}
