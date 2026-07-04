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
    /** Tamanho máximo do anexo. */
    protected const MAX_IMG_BYTES = 5 * 1024 * 1024;
    /** @var list<string> */
    protected const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    /** @var list<string> */
    protected const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    public function __construct(
        protected ConversationService $conversations,
        protected CacheRepository $cache,
        protected FilesystemFactory $filesystem,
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
            [$attachment, $err] = $this->storeImage($file, (int) $conversation->id);
            if ($err !== null) {
                return new JsonResponse(['error' => $err], $err === 'file_too_large' ? 413 : 422);
            }
        }

        $message = $this->conversations->postMessage($conversation, $actor, $text, $attachment);

        return new JsonResponse(['data' => [
            'conversation_id' => (int) $conversation->id,
            'message_id'      => (int) $message->id,
            'created_at'      => $message->created_at?->toIso8601String(),
        ]], 201);
    }

    /**
     * Valida e armazena a imagem no disco privado sob `chat/`. Devolve
     * [filename, null] em sucesso ou [null, codigoDeErro] em falha.
     *
     * @return array{0: ?string, 1: ?string}
     */
    protected function storeImage(UploadedFileInterface $file, int $conversationId): array
    {
        if ($file->getError() !== UPLOAD_ERR_OK) {
            return [null, 'upload_error'];
        }
        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_IMG_BYTES) {
            return [null, 'file_too_large'];
        }
        $ext = strtolower(pathinfo($file->getClientFilename() ?? '', PATHINFO_EXTENSION) ?: 'jpg');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return [null, 'invalid_extension'];
        }
        $stream = $file->getStream();
        $stream->rewind();
        $head = $stream->read(8192);
        $stream->rewind();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: '';
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return [null, 'invalid_mime'];
        }

        $filename = 'chat_' . $conversationId . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $this->filesystem->disk('marketplace-private')->put('chat/' . $filename, $file->getStream());

        return [$filename, null];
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
