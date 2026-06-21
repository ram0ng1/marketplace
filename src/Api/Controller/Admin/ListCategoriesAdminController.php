<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;

class ListCategoriesAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $rows = Category::withCount('products')->orderBy('sort_order')->orderBy('name')->get()
            ->map(fn(Category $c) => [
                'id'             => $c->id,
                'name'           => $c->name,
                'slug'           => $c->slug,
                'parent_id'      => $c->parent_id,
                'type'           => $c->type,
                'sort_order'     => $c->sort_order,
                'products_count' => $c->products_count,
            ]);
        return new JsonResponse(['data' => $rows]);
    }
}
