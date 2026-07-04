<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\GiftCard;

/**
 * Invalida um gift card (status void), zerando o saldo utilizável. Não apaga a
 * linha — mantém o histórico e as redenções já feitas.
 */
class VoidGiftCardController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $card = GiftCard::query()->find($id);
        if ($card === null) {
            throw new RouteNotFoundException();
        }

        $card->status = GiftCard::STATUS_VOID;
        $card->save();

        return new EmptyResponse(204);
    }
}
