<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;

class UpdateCategoryController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $cat = Category::find($id);
        if (! $cat) throw new RouteNotFoundException();

        $b = (array) $request->getParsedBody();
        foreach (['name', 'slug'] as $f) {
            if (array_key_exists($f, $b)) $cat->$f = $b[$f];
        }
        if (array_key_exists('parent_id', $b)) {
            $cat->parent_id = (isset($b['parent_id']) && (int) $b['parent_id'] > 0) ? (int) $b['parent_id'] : null;
        }
        if (isset($b['type']) && in_array($b['type'], ['physical', 'digital'], true)) {
            $cat->type = $b['type'];
        }
        if (array_key_exists('sort_order', $b)) $cat->sort_order = (int) $b['sort_order'];
        $cat->save();
        return new JsonResponse(['data' => ['id' => $cat->id]]);
    }
}
