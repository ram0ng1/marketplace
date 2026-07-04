<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\GiftCard;

/**
 * Lista os gift cards que o ator COMPROU (para acompanhar entrega e saldo). O
 * código só aparece quando o cartão já está ativo.
 */
class ListMyGiftCardsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        /** @var \Illuminate\Support\Collection<int, GiftCard> $cards */
        $cards = GiftCard::query()
            ->where('purchaser_id', (int) $actor->id)
            ->orderBy('id', 'desc')
            ->get();

        $data = $cards->map(fn (GiftCard $c) => [
            'id'              => (int) $c->id,
            'code'            => $c->status === GiftCard::STATUS_ACTIVE || $c->status === GiftCard::STATUS_DEPLETED ? $c->code : null,
            'initial_amount'  => (float) $c->initial_amount,
            'balance'         => (float) $c->balance,
            'status'          => $c->status,
            'recipient_email' => $c->recipient_email,
            'delivered'       => $c->delivered_at !== null,
            'created_at'      => $c->created_at?->toIso8601String(),
        ])->values();

        return new JsonResponse(['data' => $data]);
    }
}
