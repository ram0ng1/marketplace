<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerSettlement;
use Ramon\Marketplace\Service\StripeCheckout;

/**
 * Re-consulta o status de onboarding da conta Connect do vendedor e atualiza
 * charges/payouts na hora — para o vendedor ver o resultado logo após concluir
 * o cadastro no Stripe, sem depender só do webhook account.updated. Se payouts
 * liberou, reprocessa os repasses retidos.
 */
class StripeConnectRefreshController implements RequestHandlerInterface
{
    public function __construct(
        protected StripeCheckout $stripe,
        protected SellerSettlement $settlement,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null || ! $seller->isConnected()) {
            return new JsonResponse(['error' => 'not_connected'], 422);
        }

        $status = $this->stripe->retrieveAccountStatus((string) $seller->stripe_account_id);
        $seller->charges_enabled = $status['charges_enabled'];
        $seller->payouts_enabled = $status['payouts_enabled'];
        $seller->save();

        if ($seller->canReceivePayouts()) {
            $this->settlement->retryHeldForSeller($seller);
        }

        return new JsonResponse(['data' => [
            'connected'       => true,
            'charges_enabled' => (bool) $seller->charges_enabled,
            'payouts_enabled' => (bool) $seller->payouts_enabled,
        ]]);
    }
}
