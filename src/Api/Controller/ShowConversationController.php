<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\ConversationMessage;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\ConversationService;

/**
 * Mostra uma conversa e seu histórico. Só o comprador ou o dono da loja veem.
 * Ao abrir, zera o contador de não-lidas do lado do ator.
 */
class ShowConversationController implements RequestHandlerInterface
{
    public function __construct(protected ConversationService $conversations) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $conversation = Conversation::query()->find($id);
        if ($conversation === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->conversations->isParticipant($conversation, $actor)) {
            throw new PermissionDeniedException();
        }

        $this->conversations->markRead($conversation, $actor);

        /** @var \Illuminate\Database\Eloquent\Collection<int, ConversationMessage> $messages */
        $messages = ConversationMessage::query()
            ->where('conversation_id', (int) $conversation->id)
            ->orderBy('id')
            ->get();

        $senderIds = $messages->pluck('sender_id')->map(fn ($x) => (int) $x)->unique()->values()->all();
        $senders = ! empty($senderIds) ? User::query()->findMany($senderIds)->keyBy('id') : collect();

        $store = Seller::query()->find((int) $conversation->seller_id);
        $buyer = User::query()->find((int) $conversation->buyer_id);
        $actorIsBuyer = (int) $conversation->buyer_id === (int) $actor->id;

        $convId = (int) $conversation->id;
        $data = $messages->map(function (ConversationMessage $m) use ($senders, $actor, $convId) {
            $sender = $senders->get((int) $m->sender_id);
            return [
                'id'          => (int) $m->id,
                'body'        => (string) $m->body,
                'mine'        => (int) $m->sender_id === (int) $actor->id,
                'sender_name' => (string) ($sender->display_name ?? $sender->username ?? ''),
                'attachment'  => $m->attachment_path
                    ? '/marketplace/my/conversations/' . $convId . '/attachment/' . $m->attachment_path
                    : null,
                'created_at'  => $m->created_at?->toIso8601String(),
            ];
        })->values();

        return new JsonResponse([
            'data' => [
                'id'         => (int) $conversation->id,
                'role'       => $actorIsBuyer ? 'buyer' : 'seller',
                'other_name' => $actorIsBuyer
                    ? (string) ($store->store_name ?? '')
                    : (string) ($buyer->display_name ?? $buyer->username ?? ''),
                'seller_id'  => (int) $conversation->seller_id,
                'messages'   => $data,
            ],
        ]);
    }
}
