<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\PackageToken;

class RevokeTokenController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $token = PackageToken::find($id);
        if (! $token) throw new RouteNotFoundException();
        if ($token->user_id !== $actor->id && ! $actor->isAdmin()) {
            throw new PermissionDeniedException();
        }

        $token->revoked_at = Carbon::now();
        $token->save();

        return new JsonResponse(['data' => ['id' => $token->id, 'revoked' => true]]);
    }
}
