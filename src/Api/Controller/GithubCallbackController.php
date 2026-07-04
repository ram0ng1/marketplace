<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\HtmlResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

/**
 * Callback do OAuth do GitHub. Verifica o `state`, troca o `code` por um
 * access token, guarda a conexão e devolve o admin para a aba de
 * configurações. Exige sessão de admin (o navegador envia o cookie no
 * redirect top-level).
 */
class GithubCallbackController implements RequestHandlerInterface
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected CacheRepository $cache,
        protected Config $config,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();
        if (! $actor->isAdmin()) throw new PermissionDeniedException();

        $params = $request->getQueryParams();
        $code = (string) ($params['code'] ?? '');
        $state = (string) ($params['state'] ?? '');

        $base = rtrim((string) $this->config->url(), '/');
        $settingsUrl = $base . '/admin';

        // O state é single-use e guarda o id do admin que iniciou o fluxo; exigir
        // que ele bata com o ator atual vincula o callback à sessão que autorizou
        // (defense-in-depth além do isAdmin() acima).
        $stateKey = 'mp.gh.oauth.' . $state;
        $stateOwner = $state !== '' ? (string) $this->cache->get($stateKey, '') : '';
        if ($code === '' || $stateOwner === '' || $stateOwner !== (string) $actor->id) {
            return $this->redirect($settingsUrl, false);
        }
        $this->cache->forget($stateKey);

        $redirectUri = $base . '/api/marketplace/github/callback';
        $token = $this->oauth->exchangeCode($code, $redirectUri);
        if (! $token) {
            return $this->redirect($settingsUrl, false);
        }

        $login = $this->oauth->viewerLogin($token);
        try {
            $this->oauth->persistConnection($token, $login);
        } catch (\Ramon\Marketplace\Service\SecureStorageUnavailableException) {
            return $this->redirect($settingsUrl, false);
        }

        return $this->redirect($settingsUrl, true);
    }

    protected function redirect(string $url, bool $ok): ResponseInterface
    {
        $safe = htmlspecialchars($url, ENT_QUOTES);
        $msg = $ok ? 'GitHub conectado. Redirecionando…' : 'Falha ao conectar ao GitHub. Redirecionando…';
        $html = '<!doctype html><meta charset="utf-8"><title>GitHub</title>'
            . '<meta http-equiv="refresh" content="1;url=' . $safe . '">'
            . '<p style="font:15px sans-serif;padding:24px">' . $msg . '</p>'
            . '<script>setTimeout(function(){location.href=' . json_encode($url) . '},800)</script>';
        return new HtmlResponse($html);
    }
}
