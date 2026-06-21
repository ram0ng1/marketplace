<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\PackageToken;

class CreateTokenController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $body = (array) $request->getParsedBody();
        $name = trim((string) ($body['name'] ?? '')) ?: 'Composer';

        do {
            $value = PackageToken::generate();
            $hash  = PackageToken::hashToken($value);
        } while (PackageToken::where('token_hash', $hash)->exists());

        $token = PackageToken::create([
            'user_id'    => $actor->id,
            'token_hash' => $hash,
            'preview'    => substr($value, 0, 6) . '…' . substr($value, -4),
            'name'       => $name,
        ]);

        return new JsonResponse(['data' => [
            'id'         => $token->id,
            'name'       => $token->name,
            'token'      => $value,
            'created_at' => $token->created_at?->toIso8601String(),
        ]], 201);
    }
}
