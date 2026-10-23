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
 * vendedor para cá com `code`+`state`. O `state` (single-use, do cache) carrega
 * o id de quem iniciou o fluxo, mas NÃO basta como prova de identidade: o `code`
 * e o `state` podem vir de partes diferentes (injeção de código de autorização).
 * Por isso o `state→userId` é confrontado com o actor da sessão, exatamente como
 * {@see StripeConnectCallbackController} e {@see GithubCallbackController} fazem —
 * sem isso, B inicia o fluxo e completa com o `code` da vítima A, gravando o
 * token `repo` de A na linha de B. Troca o code, resolve o login e grava o token
 * CIFRADO (§49) na linha do vendedor. Redireciona de volta para "Meus produtos".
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

        // O cookie de sessão acompanha o redirect de topo do GitHub, então o
        // vendedor legítimo chega aqui autenticado. Exigir que o dono do state
        // seja o actor atual rejeita um `code` completado sob state de terceiro.
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest() || (int) $userId !== (int) $actor->id) {
            return new RedirectResponse($back.'?github=error');
        }

        $seller = Seller::query()->where('user_id', $userId)->first();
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
