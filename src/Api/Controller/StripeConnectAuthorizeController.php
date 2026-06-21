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
use Ramon\Marketplace\Service\StripeConnectService;

/**
 * Gera a URL de autorização do Stripe Connect para o vendedor logado, com um
 * `state` anti-CSRF ligado ao id do ator (TTL curto). Espelha o
 * GithubAuthorizeController, mas é per-vendedor (não admin-global).
 */
class StripeConnectAuthorizeController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeConnectService $connect,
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

        if (! (bool) $this->settings->get('marketplace.sellers_enabled', false)) {
            return new JsonResponse(['error' => 'sellers_disabled'], 403);
        }
        if (Seller::forUser($actor) === null) {
            return new JsonResponse(['error' => 'no_store'], 422);
        }
        if (! $this->connect->isConfigured()) {
            return new JsonResponse(['error' => 'not_configured'], 422);
        }

        $state = bin2hex(random_bytes(16));
        $this->cache->put('mp.sc.oauth.'.$state, (string) $actor->id, 600);

        $redirectUri = rtrim((string) $this->config->url(), '/').'/api/marketplace/connect/callback';

        return new JsonResponse(['data' => ['url' => $this->connect->authorizeUrl($state, $redirectUri)]]);
    }
}
