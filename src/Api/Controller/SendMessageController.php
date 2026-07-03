<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\User;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\ConversationService;

/**
 * Posta uma mensagem no chat de suporte. O alvo é uma conversa existente
 * (conversation_id) ou um vendedor (seller_id) — nesse caso o ator vira o
 * comprador e a conversa é criada/reusada. Rate limit por ator.
 */
class SendMessageController implements RequestHandlerInterface
{
    /** Mensagens permitidas por janela. */
    protected const MAX_PER_WINDOW = 30;
    /** Janela em segundos. */
    protected const WINDOW_SECONDS = 60;

    public function __construct(
        protected ConversationService $conversations,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $body = (array) $request->getParsedBody();
        $text = trim((string) ($body['body'] ?? ''));
        if ($text === '') {
            return new JsonResponse(['error' => 'empty_body'], 422);
        }

        $bucket = 'mp.msg.' . (int) $actor->id;
        $count = (int) $this->cache->get($bucket, 0);
        if ($count >= self::MAX_PER_WINDOW) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }

        $conversation = $this->resolveConversation($actor, $body);
        if ($conversation === null) {
            return new JsonResponse(['error' => 'invalid_target'], 422);
        }
        if (! $this->conversations->isParticipant($conversation, $actor)) {
            throw new PermissionDeniedException();
        }

        $this->cache->put($bucket, $count + 1, self::WINDOW_SECONDS);
        $message = $this->conversations->postMessage($conversation, $actor, $text);

        return new JsonResponse(['data' => [
            'conversation_id' => (int) $conversation->id,
            'message_id'      => (int) $message->id,
            'created_at'      => $message->created_at?->toIso8601String(),
        ]], 201);
    }

    /**
     * Resolve o alvo a partir do corpo: conversation_id (thread existente) ou
     * seller_id (o ator inicia como comprador). Devolve null quando o alvo é
     * inválido ou o vendedor está inacessível.
     *
     * @param array<string, mixed> $body
     */
    protected function resolveConversation(User $actor, array $body): ?Conversation
    {
        $conversationId = (int) ($body['conversation_id'] ?? 0);
        if ($conversationId > 0) {
            return Conversation::query()->find($conversationId);
        }

        $sellerId = (int) ($body['seller_id'] ?? 0);
        if ($sellerId <= 0) {
            return null;
        }
        $seller = Seller::query()->find($sellerId);
        if ($seller === null || ! $seller->isActive()) {
            return null;
        }

        return $this->conversations->openThread($actor, $seller);
    }
}
