<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\GitHubOAuth;
use Ramon\Marketplace\Service\TokenCipher;

/**
 * Lista os repositórios do GitHub DO VENDEDOR logado, usando o token cifrado
 * dele (não o token global do admin). Alimenta o seletor de repo no form de
 * produto Composer do vendedor.
 */
class SellerGithubReposController implements RequestHandlerInterface
{
    public function __construct(
        protected GitHubOAuth $oauth,
        protected TokenCipher $cipher,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }
        $seller = Seller::forUser($actor);
        $token = $seller !== null ? $this->cipher->decrypt((string) $seller->github_token) : '';
        if ($token === '') {
            return new JsonResponse(['error' => 'not_connected'], 422);
        }

        return new JsonResponse(['data' => $this->oauth->listRepos($token)]);
    }
}
