<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;

class DeleteCategoryController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $cat = Category::find($id);
        if (! $cat) throw new RouteNotFoundException();

        if ($cat->products()->where('active', true)->count() > 0) {
            return new JsonResponse(['error' => 'has_products'], 409);
        }
        $cat->delete();
        return new EmptyResponse(204);
    }
}
