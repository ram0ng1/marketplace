<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Service\GitHubOAuth;

class GithubDisconnectController extends AbstractAdminController
{
    public function __construct(
        protected GitHubOAuth $oauth,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $this->oauth->disconnect();
        return new JsonResponse(['data' => ['connected' => false]]);
    }
}
