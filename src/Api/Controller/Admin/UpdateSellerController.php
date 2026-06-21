<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Notification\NotificationSyncer;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Notification\SellerApprovedBlueprint;
use Ramon\Marketplace\Notification\SellerVerifiedBlueprint;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Support\SellerPresenter;

/**
 * Decisão administrativa sobre uma loja: aprovar (status=active), suspender
 * (status=suspended) ou reverter para pending, e definir um override de
 * comissão para o vendedor (commission_rate, percentual; null = usa o global
 * marketplace.commission_percent). Único caminho que muda status/comissão —
 * o vendedor não pode (ver SaveMyStoreController).
 */
class UpdateSellerController extends AbstractAdminController
{
    public function __construct(
        protected NotificationSyncer $notifications,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $seller = Seller::query()->with('user')->withCount('products')->find($id);
        if (! $seller) {
            throw new RouteNotFoundException();
        }

        $oldStatus   = $seller->status;
        $oldVerified = (bool) $seller->verified;

        $body = (array) $request->getParsedBody();

        if (array_key_exists('status', $body)) {
            $status = (string) $body['status'];
            if (! in_array($status, Seller::STATUSES, true)) {
                return new JsonResponse(['error' => 'invalid_status'], 422);
            }
            $seller->status = $status;
        }

        if (array_key_exists('verified', $body)) {
            $seller->setAttribute('verified', filter_var($body['verified'], FILTER_VALIDATE_BOOLEAN));
        }

        if (array_key_exists('commission_rate', $body)) {
            $raw = $body['commission_rate'];
            if ($raw === null || $raw === '') {
                $seller->commission_rate = null;
            } else {
                $seller->commission_rate = max(0.0, min(100.0, (float) $raw));
            }
        }

        $seller->save();

        if ($oldStatus !== Seller::STATUS_ACTIVE
            && $seller->status === Seller::STATUS_ACTIVE
            && $seller->user !== null
        ) {
            $this->notifications->sync(
                new SellerApprovedBlueprint($seller, $seller->user),
                [$seller->user]
            );
        }

        // Selo de verificada recém-ligado: avisa o dono — mas só se ele ainda
        // tem a permissão de vender (a notificação é exclusiva de vendedores).
        if (! $oldVerified
            && (bool) $seller->verified === true
            && $seller->user !== null
            && $seller->user->hasPermission('marketplace.sell')
        ) {
            $this->notifications->sync(
                new SellerVerifiedBlueprint($seller, $seller->user),
                [$seller->user]
            );
        }

        return new JsonResponse(['data' => SellerPresenter::forAdmin($seller)]);
    }
}
