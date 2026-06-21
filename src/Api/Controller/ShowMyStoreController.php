<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\SellerGate;
use Ramon\Marketplace\Support\SellerPresenter;

/**
 * Retorna a loja do ator autenticado (ou null se ele ainda não tem uma),
 * junto de meta.can_sell para o frontend decidir entre mostrar o CTA "abrir
 * loja" ou o painel de gestão. Não falha quando o recurso está desligado —
 * apenas sinaliza enabled=false.
 */
class ShowMyStoreController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerGate $gate,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);

        return new JsonResponse([
            'data' => $seller ? SellerPresenter::forOwner($seller) : null,
            'meta' => [
                'enabled'  => (bool) $this->settings->get('marketplace.sellers_enabled', false),
                'can_sell' => $this->gate->canSell($actor),
            ],
        ]);
    }
}
