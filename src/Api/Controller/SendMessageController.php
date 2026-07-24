<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\User;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\ConversationService;
use Ramon\Marketplace\Support\ImageUploadGuard;
use Ramon\Marketplace\Support\ValidatedUpload;

/**
 * Posta uma mensagem no chat de suporte. O alvo é uma conversa existente
 * (conversation_id) ou um vendedor (seller_id) — nesse caso o ator vira o
 * comprador e a conversa é criada/reusada. Aceita uma imagem opcional (anexo).
 * Rate limit por ator.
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
        protected FilesystemFactory $filesystem,
        protected ImageUploadGuard $imageGuard,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $body = (array) $request->getParsedBody();
        $text = trim((string) ($body['body'] ?? ''));
        /** @var ?UploadedFileInterface $file */
        $file = $request->getUploadedFiles()['image'] ?? null;

        if ($text === '' && $file === null) {
            return new JsonResponse(['error' => 'empty_body'], 422);
        }

        $conversation = $this->resolveConversation($actor, $body);
        if ($conversation === null) {
            return new JsonResponse(['error' => 'invalid_target'], 422);
        }
        if (! $this->conversations->isParticipant($conversation, $actor)) {
            throw new PermissionDeniedException();
        }

        // Rate limit atômico ANTES do trabalho caro (armazenar imagem): add
        // (SETNX com TTL) + increment fecham a janela TOCTOU do get/check/put —
        // POSTs paralelos incrementam o MESMO contador em vez de lerem o mesmo
        // valor e cada um avançar +1, o que deixava furar o teto e inundar o
        // destinatário.
        $bucket = 'mp.msg.' . (int) $actor->id;
        $this->cache->add($bucket, 0, self::WINDOW_SECONDS);
        if ((int) $this->cache->increment($bucket) > self::MAX_PER_WINDOW) {
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }

        $attachment = null;
        if ($file !== null) {
            $check = $this->imageGuard->validate($file);
            if ($check instanceof JsonResponse) {
                return $check;
            }
            $attachment = $this->storeImage($check, (int) $conversation->id);
        }

        $message = $this->conversations->postMessage($conversation, $actor, $text, $attachment);

        return new JsonResponse(['data' => [
            'conversation_id' => (int) $conversation->id,
            'message_id'      => (int) $message->id,
            'created_at'      => $message->created_at?->toIso8601String(),
        ]], 201);
    }

    /**
     * Armazena a imagem já validada no disco privado sob `chat/`. A validação
     * (tamanho, extensão, MIME) vive no {@see ImageUploadGuard}; aqui só geramos
     * o nome server-side e persistimos. Devolve o filename armazenado.
     */
    protected function storeImage(ValidatedUpload $upload, int $conversationId): string
    {
        $filename = 'chat_' . $conversationId . '_' . bin2hex(random_bytes(8)) . '.' . $upload->ext;
        $this->filesystem->disk('marketplace-private')->put('chat/' . $filename, $upload->file->getStream());

        return $filename;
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
