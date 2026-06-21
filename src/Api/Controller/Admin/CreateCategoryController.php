<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;

class CreateCategoryController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $b = (array) $request->getParsedBody();
        $name = trim((string) ($b['name'] ?? ''));
        if ($name === '') return new JsonResponse(['error' => 'name_required'], 422);

        $slug = Str::slug($b['slug'] ?? $name);
        if (Category::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $parentId = isset($b['parent_id']) && (int) $b['parent_id'] > 0 ? (int) $b['parent_id'] : null;
        $cat = Category::create([
            'name'       => $name,
            'slug'       => $slug,
            'parent_id'  => $parentId,
            'type'       => in_array($b['type'] ?? 'physical', ['physical', 'digital'], true) ? $b['type'] : 'physical',
            'sort_order' => (int) ($b['sort_order'] ?? 0),
        ]);
        return new JsonResponse(['data' => ['id' => $cat->id]], 201);
    }
}
