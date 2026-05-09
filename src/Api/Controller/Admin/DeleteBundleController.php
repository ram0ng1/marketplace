<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Bundle;

class DeleteBundleController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $bundle = Bundle::find($id);
        if (! $bundle) throw new RouteNotFoundException();

        // Cascade já remove pivot e cart_items via FK onDelete cascade.
        $bundle->delete();
        return new EmptyResponse(204);
    }
}
