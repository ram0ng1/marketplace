<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;

/**
 * Endpoint de leitura single-row para o admin. Espelha o
 * `ListCategoriesAdminController` no shape de payload — útil para
 * integradores externos e para a UI quando o admin abre uma categoria
 * diretamente por ID em vez de filtrar a listagem.
 */
class ShowCategoryAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $category = Category::withCount('products')->find($id);
        if (! $category) {
            throw new RouteNotFoundException();
        }
        return new JsonResponse(['data' => [
            'id'             => $category->id,
            'name'           => $category->name,
            'slug'           => $category->slug,
            'parent_id'      => $category->parent_id,
            'type'           => $category->type,
            'sort_order'     => $category->sort_order,
            'products_count' => $category->products_count,
        ]]);
    }
}
