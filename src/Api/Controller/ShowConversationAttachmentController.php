<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Conversation;
use Ramon\Marketplace\ConversationMessage;
use Ramon\Marketplace\Service\ConversationService;

/**
 * Serve o anexo de imagem de uma mensagem, do disco privado, apenas para um
 * PARTICIPANTE da conversa. O nome do arquivo é validado por allowlist e tem de
 * pertencer a uma mensagem daquela conversa (anti-IDOR e anti-traversal).
 */
class ShowConversationAttachmentController implements RequestHandlerInterface
{
    /** @var array<string, string> */
    protected const MIME = [
        'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg',
        'png' => 'image/png', 'gif' => 'image/gif', 'webp' => 'image/webp',
    ];

    public function __construct(
        protected ConversationService $conversations,
        protected FilesystemFactory $filesystem,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $params = $request->getQueryParams();
        $id = (int) ($params['id'] ?? 0);
        $name = (string) ($params['name'] ?? '');

        if (! preg_match('/\A[a-z0-9_]{1,80}\.(jpg|jpeg|png|gif|webp)\z/', $name, $m)) {
            throw new RouteNotFoundException();
        }

        $conversation = Conversation::query()->find($id);
        if ($conversation === null) {
            throw new RouteNotFoundException();
        }
        if (! $this->conversations->isParticipant($conversation, $actor)) {
            throw new PermissionDeniedException();
        }

        $belongs = ConversationMessage::query()
            ->where('conversation_id', $id)
            ->where('attachment_path', $name)
            ->exists();
        if (! $belongs) {
            throw new RouteNotFoundException();
        }

        $disk = $this->filesystem->disk('marketplace-private');
        if (! $disk->exists('chat/' . $name)) {
            throw new RouteNotFoundException();
        }

        $resource = $disk->readStream('chat/' . $name);
        if ($resource === null) {
            throw new RouteNotFoundException();
        }

        return (new Response())
            ->withBody(new Stream($resource))
            ->withHeader('Content-Type', self::MIME[strtolower($m[1])])
            ->withHeader('Content-Disposition', 'inline')
            ->withHeader('X-Content-Type-Options', 'nosniff')
            ->withHeader('Cache-Control', 'private, max-age=86400');
    }
}
