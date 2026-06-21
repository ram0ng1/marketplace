<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Config;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

/**
 * Gera a URL de autorização do GitHub com um `state` anti-CSRF guardado
 * em cache (TTL curto). O admin é redirecionado pelo frontend para essa
 * URL; o GitHub volta no callback.
 */
class GithubAuthorizeController extends AbstractAdminController
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected CacheRepository $cache,
        protected Config $config,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        if (! $this->oauth->isConfigured()) {
            return new JsonResponse(['error' => 'not_configured'], 422);
        }

        $state = bin2hex(random_bytes(16));
        $this->cache->put('mp.gh.oauth.' . $state, '1', 600);

        $redirectUri = rtrim((string) $this->config->url(), '/') . '/api/marketplace/github/callback';

        return new JsonResponse(['data' => ['url' => $this->oauth->authorizeUrl($state, $redirectUri)]]);
    }
}
