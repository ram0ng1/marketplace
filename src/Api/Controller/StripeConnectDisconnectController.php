<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;

/**
 * Desfaz o vínculo local com a conta Stripe do vendedor. Limpa só o nosso
 * lado (id da conta + flags) — repasses futuros deixam de acontecer. A conta
 * Stripe do vendedor segue existindo; reconectar é só refazer o OAuth.
 */
class StripeConnectDisconnectController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller !== null) {
            $seller->stripe_account_id = null;
            $seller->charges_enabled = false;
            $seller->payouts_enabled = false;
            $seller->stripe_connected_at = null;
            $seller->save();
        }

        return new JsonResponse(['data' => ['connected' => false]]);
    }
}
