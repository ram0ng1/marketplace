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

        // gera até achar um token único
        do {
            $value = PackageToken::generate();
        } while (PackageToken::where('token', $value)->exists());

        $token = PackageToken::create([
            'user_id' => $actor->id,
            'token'   => $value,
            'name'    => $name,
        ]);

        // Retorna o token em texto claro APENAS neste momento
        return new JsonResponse(['data' => [
            'id'         => $token->id,
            'name'       => $token->name,
            'token'      => $token->token,
            'created_at' => $token->created_at?->toIso8601String(),
        ]], 201);
    }
}
