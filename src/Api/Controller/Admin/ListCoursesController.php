<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\Product;

class ListCoursesController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $search = trim((string) ($request->getQueryParams()['search'] ?? ''));

        $query = Course::query()->orderByDesc('id');
        if ($search !== '') {
            $query->where('title', 'like', '%' . $search . '%');
        }

        $courses = $query->get();

        $productCounts = Product::query()
            ->whereIn('course_id', $courses->pluck('id')->all())
            ->selectRaw('course_id, count(*) as total')
            ->groupBy('course_id')
            ->pluck('total', 'course_id');

        $data = $courses->map(fn (Course $c) => [
            'id'            => (int) $c->id,
            'title'         => $c->title,
            'slug'          => $c->slug,
            'active'        => (bool) $c->active,
            'lesson_count'  => (int) $c->lesson_count,
            'product_count' => (int) ($productCounts[$c->id] ?? 0),
        ])->all();

        return new JsonResponse(['data' => $data]);
    }
}
