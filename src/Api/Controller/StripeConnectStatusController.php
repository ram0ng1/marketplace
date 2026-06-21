<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\StripeConnectService;

/**
 * Status da conexão Stripe Connect da loja do ator. Nunca devolve o
 * account_id em si — só o booleano `connected` e as flags de onboarding.
 */
class StripeConnectStatusController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeConnectService $connect,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);

        return new JsonResponse(['data' => [
            'configured'      => $this->connect->isConfigured(),
            'connected'       => $seller !== null && $seller->isConnected(),
            'charges_enabled' => $seller !== null && (bool) $seller->charges_enabled,
            'payouts_enabled' => $seller !== null && (bool) $seller->payouts_enabled,
        ]]);
    }
}
