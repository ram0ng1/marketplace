<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\ConversationMessage;
use Ramon\Marketplace\Seller;

/**
 * Lista as conversas do ator nos dois papéis: as que ele abriu como comprador
 * e as da sua loja (se for vendedor). Cada item traz o outro lado, o preview
 * da última mensagem e o contador de não-lidas do papel do ator.
 */
class ListMyConversationsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        $sellerId = $seller !== null ? (int) $seller->id : 0;

        $query = Conversation::query()->where('buyer_id', (int) $actor->id);
        if ($sellerId > 0) {
            $query->orWhere('seller_id', $sellerId);
        }
        /** @var \Illuminate\Database\Eloquent\Collection<int, Conversation> $conversations */
        $conversations = $query->orderBy('last_message_at', 'desc')->get();

        $convIds  = $conversations->pluck('id')->map(fn ($x) => (int) $x)->all();
        $buyerIds = $conversations->pluck('buyer_id')->map(fn ($x) => (int) $x)->unique()->values()->all();
        $sellerIds = $conversations->pluck('seller_id')->map(fn ($x) => (int) $x)->unique()->values()->all();

        $buyers  = ! empty($buyerIds) ? User::query()->findMany($buyerIds)->keyBy('id') : collect();
        $sellers = ! empty($sellerIds) ? Seller::query()->findMany($sellerIds)->keyBy('id') : collect();
        $lastMessages = $this->lastMessages($convIds);

        $data = $conversations->map(function (Conversation $c) use ($actor, $buyers, $sellers, $lastMessages) {
            $actorIsBuyer = (int) $c->buyer_id === (int) $actor->id;
            $buyer = $buyers->get((int) $c->buyer_id);
            $store = $sellers->get((int) $c->seller_id);
            $last = $lastMessages->get((int) $c->id);

            return [
                'id'              => (int) $c->id,
                'role'            => $actorIsBuyer ? 'buyer' : 'seller',
                'other_name'      => $actorIsBuyer
                    ? (string) ($store->store_name ?? '')
                    : (string) ($buyer->display_name ?? $buyer->username ?? ''),
                'seller_id'       => (int) $c->seller_id,
                'last_preview'    => $last !== null ? mb_substr((string) $last->body, 0, 120) : '',
                'last_message_at' => $c->last_message_at?->toIso8601String(),
                'unread'          => $actorIsBuyer ? (int) $c->buyer_unread : (int) $c->seller_unread,
            ];
        })->values();

        return new JsonResponse([
            'data' => $data,
            'meta' => ['has_store' => $sellerId > 0],
        ]);
    }

    /**
     * Última mensagem por conversa, via MAX(id) para não hidratar todo o
     * histórico. Devolve mapa conversation_id => ConversationMessage.
     *
     * @param list<int> $convIds
     * @return \Illuminate\Support\Collection<int, ConversationMessage>
     */
    protected function lastMessages(array $convIds): \Illuminate\Support\Collection
    {
        if (empty($convIds)) {
            return collect();
        }
        $maxIds = ConversationMessage::query()
            ->whereIn('conversation_id', $convIds)
            ->selectRaw('MAX(id) as mid')
            ->groupBy('conversation_id')
            ->pluck('mid')
            ->map(fn ($x) => (int) $x)
            ->all();

        return ConversationMessage::query()->findMany($maxIds)->keyBy('conversation_id');
    }
}
