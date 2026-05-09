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

        // Gera plaintext até achar hash único. SHA-256 sobre 24 bytes random
        // = espaço de 2^192 — colisão é virtualmente impossível, mas
        // mantemos o loop por contrato.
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

        // Plaintext é retornado UMA VEZ — depois disso só o hash existe no
        // DB e o usuário precisa guardar a chave em segurança. Igual ao
        // padrão de "Personal Access Token" do GitHub/GitLab.
        return new JsonResponse(['data' => [
            'id'         => $token->id,
            'name'       => $token->name,
            'token'      => $value,
            'created_at' => $token->created_at?->toIso8601String(),
        ]], 201);
    }
}
