<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

class GithubStatusController extends AbstractAdminController
{
    public function __construct(
        protected GitHubOAuth $oauth,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        return new JsonResponse(['data' => [
            'configured' => $this->oauth->isConfigured(),
            'connected'  => $this->oauth->token() !== '',
            'login'      => $this->oauth->connectedLogin() ?: null,
        ]]);
    }
}
