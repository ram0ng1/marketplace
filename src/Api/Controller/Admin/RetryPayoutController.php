<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\MarketplacePayout;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerSettlement;

/**
 * Reprocessa um repasse retido/falho. Reusa o SellerSettlement (idempotente)
 * para tentar criar o Transfer novamente — útil quando a conta do vendedor
 * acabou de liberar payouts ou após uma falha transitória.
 */
class RetryPayoutController extends AbstractAdminController
{
    public function __construct(
        protected SellerSettlement $settlement,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $payout = MarketplacePayout::query()->find($id);
        if ($payout === null) {
            throw new RouteNotFoundException();
        }

        $seller = Seller::query()->find($payout->seller_id);
        if ($seller === null) {
            throw new RouteNotFoundException();
        }

        $this->settlement->retryHeldForSeller($seller);

        $fresh = MarketplacePayout::query()->find($id);

        return new JsonResponse(['data' => [
            'id'                 => $id,
            'status'             => $fresh?->status,
            'stripe_transfer_id' => $fresh?->stripe_transfer_id,
        ]]);
    }
}
