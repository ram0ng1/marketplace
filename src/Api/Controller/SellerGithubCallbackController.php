<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\RedirectResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\GitHubOAuth;
use Ramon\Marketplace\Service\TokenCipher;

/**
 * Callback do OAuth GitHub por-vendedor: o GitHub redireciona o browser do
 * vendedor para cá com `code`+`state`. O `state` (single-use, do cache) prova a
 * identidade — padrão OAuth (GET com state, sem CSRF token). Troca o code,
 * resolve o login e grava o token CIFRADO (§49) na linha do vendedor. Redireciona
 * de volta para "Meus produtos" com um flag de resultado.
 */
class SellerGithubCallbackController implements RequestHandlerInterface
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected CacheRepository $cache,
        protected Config $config,
        protected TokenCipher $cipher,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $base = rtrim((string) $this->config->url(), '/');
        $back = $base.'/my/products';

        $q = $request->getQueryParams();
        $code = trim((string) ($q['code'] ?? ''));
        $state = trim((string) ($q['state'] ?? ''));
        if ($code === '' || $state === '') {
            return new RedirectResponse($back.'?github=error');
        }

        $cacheKey = 'mp.sgh.oauth.'.$state;
        $userId = (int) ($this->cache->get($cacheKey) ?? 0);
        $this->cache->forget($cacheKey);
        if ($userId <= 0) {
            return new RedirectResponse($back.'?github=error');
        }

        // O state liga o fluxo ao vendedor que iniciou; cruzamos com o ator da
        // sessão (callback é navegação top-level, então o cookie chega) para não
        // gravar o token OAuth numa loja a partir de um code redirecionado para
        // outra sessão. Espelha o StripeConnectCallbackController.
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest() || (int) $actor->id !== $userId) {
            return new RedirectResponse($back.'?github=error');
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new RedirectResponse($back.'?github=error');
        }

        $redirectUri = $base.'/api/marketplace/seller-github/callback';
        $token = $this->oauth->exchangeCode($code, $redirectUri);
        if ($token === null) {
            return new RedirectResponse($back.'?github=error');
        }

        try {
            $seller->github_token = $this->cipher->encrypt($token);
        } catch (\Ramon\Marketplace\Service\SecureStorageUnavailableException) {
            return new RedirectResponse($back.'?github=error');
        }
        $seller->github_login = $this->oauth->viewerLogin($token) ?? '';
        $seller->save();

        return new RedirectResponse($back.'?github=connected');
    }
}
