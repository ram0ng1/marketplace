<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\PackageToken;

class ListTokensController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $tokens = PackageToken::where('user_id', $actor->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($t) => [
                'id'           => $t->id,
                'name'         => $t->name,
                // Preview "mp_xxxx…xxxx" salvo no momento da criação —
                // o plaintext não vive no DB, então não dá pra reconstruir.
                'preview'      => $t->preview ?: '—',
                'last_used_at' => $t->last_used_at?->toIso8601String(),
                'revoked_at'   => $t->revoked_at?->toIso8601String(),
                'created_at'   => $t->created_at?->toIso8601String(),
            ]);

        return new JsonResponse(['data' => $tokens]);
    }
}
