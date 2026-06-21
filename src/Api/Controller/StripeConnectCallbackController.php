<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Config;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\HtmlResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\StripeCheckout;
use Ramon\Marketplace\Service\StripeConnectService;

/**
 * Callback OAuth do Stripe Connect. Valida o `state` (ligado ao ator), troca o
 * `code` pelo id da conta (acct_…), grava no Seller e busca o status de
 * onboarding. O navegador envia o cookie de sessão no redirect top-level, então
 * o ator é o próprio vendedor. Devolve para /my/store.
 */
class StripeConnectCallbackController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeConnectService $connect,
        protected StripeCheckout $stripe,
        protected CacheRepository $cache,
        protected Config $config,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $params = $request->getQueryParams();
        $code = (string) ($params['code'] ?? '');
        $state = (string) ($params['state'] ?? '');

        $base = rtrim((string) $this->config->url(), '/');
        $storeUrl = $base.'/my/store';

        $stateKey = 'mp.sc.oauth.'.$state;
        $boundUserId = $this->cache->get($stateKey);
        if ($code === '' || $state === '' || $boundUserId === null) {
            return $this->redirect($storeUrl, false);
        }
        $this->cache->forget($stateKey);

        // O state é ligado ao id do vendedor que iniciou — não aceita um code
        // redirecionado para outra sessão.
        if ((int) $boundUserId !== (int) $actor->id) {
            return $this->redirect($storeUrl, false);
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return $this->redirect($storeUrl, false);
        }

        $accountId = $this->connect->exchangeCode($code);
        if ($accountId === null) {
            return $this->redirect($storeUrl, false);
        }

        $status = $this->stripe->retrieveAccountStatus($accountId);
        $seller->stripe_account_id = $accountId;
        $seller->charges_enabled = $status['charges_enabled'];
        $seller->payouts_enabled = $status['payouts_enabled'];
        $seller->stripe_connected_at = Carbon::now();
        $seller->save();

        return $this->redirect($storeUrl, true);
    }

    protected function redirect(string $url, bool $ok): ResponseInterface
    {
        $safe = htmlspecialchars($url, ENT_QUOTES);
        $msg = $ok ? 'Conta Stripe conectada. Redirecionando…' : 'Falha ao conectar a conta Stripe. Redirecionando…';
        $html = '<!doctype html><meta charset="utf-8"><title>Stripe</title>'
            .'<meta http-equiv="refresh" content="1;url='.$safe.'">'
            .'<p style="font:15px sans-serif;padding:24px">'.$msg.'</p>'
            .'<script>setTimeout(function(){location.href='.json_encode($url).'},800)</script>';

        return new HtmlResponse($html);
    }
}
