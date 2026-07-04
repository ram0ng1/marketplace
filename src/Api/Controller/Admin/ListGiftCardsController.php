<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\GiftCard;

class ListGiftCardsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        /** @var \Illuminate\Support\Collection<int, GiftCard> $cards */
        $cards = GiftCard::query()->orderBy('id', 'desc')->get();

        $rows = $cards
            ->map(fn (GiftCard $c) => [
                'id'              => (int) $c->id,
                'code'            => $c->code,
                'initial_amount'  => (float) $c->initial_amount,
                'balance'         => (float) $c->balance,
                'status'          => $c->status,
                'purchaser_id'    => $c->purchaser_id !== null ? (int) $c->purchaser_id : null,
                'recipient_email' => $c->recipient_email,
                'delivered'       => $c->delivered_at !== null,
                'activated_at'    => $c->activated_at?->toIso8601String(),
                'created_at'      => $c->created_at?->toIso8601String(),
            ]);

        return new JsonResponse(['data' => $rows]);
    }
}
