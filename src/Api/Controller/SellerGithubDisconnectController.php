<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;

/**
 * Desconecta a conta GitHub do vendedor logado: limpa o token cifrado e o login
 * da linha do vendedor. (Revogar o token no GitHub é responsabilidade do dono.)
 */
class SellerGithubDisconnectController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        $seller = Seller::forUser($actor);
        if ($seller !== null) {
            $seller->github_token = null;
            $seller->github_login = null;
            $seller->save();
        }

        return new JsonResponse(['data' => ['connected' => false]]);
    }
}
