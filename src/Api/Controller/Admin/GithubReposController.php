<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

class GithubReposController extends AbstractAdminController
{
    public function __construct(
        protected GitHubOAuth $oauth,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $token = $this->oauth->token();
        if ($token === '') {
            return new JsonResponse(['error' => 'not_connected'], 422);
        }

        return new JsonResponse(['data' => $this->oauth->listRepos($token)]);
    }
}
