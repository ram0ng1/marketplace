<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\PermissionDeniedException;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;

abstract class AbstractAdminController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();
        if (! $actor->isAdmin()) throw new PermissionDeniedException();
        return $this->process($request);
    }

    abstract protected function process(ServerRequestInterface $request): ResponseInterface;
}
