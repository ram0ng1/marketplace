<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Category;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\Product;

/**
 * Cria um produto digital já vinculado a um curso (course_id), pronto
 * para aparecer na loja. Atalho para o fluxo de venda — o admin define
 * só o preço; o resto vem do curso. Mantém o modelo desacoplado (curso
 * é entidade própria; o produto é a unidade vendável).
 */
class CreateCourseProductController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $courseId = (int) ($request->getQueryParams()['id'] ?? 0);
        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        $categoryId = (int) (Category::query()->min('id') ?? 0);
        if ($categoryId <= 0) {
            return new JsonResponse(['error' => 'category_required'], 422);
        }

        $body = (array) $request->getParsedBody();
        $price = (float) ($body['price'] ?? 0);

        $slug = Str::slug($course->title) ?: 'curso';
        if (Product::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $product = Product::create([
            'category_id'  => $categoryId,
            'name'         => $course->title,
            'slug'         => $slug,
            'price'        => max(0, $price),
            'type'         => 'course',
            'description'  => $course->overview,
            'image'        => $course->image,
            'active'       => true,
            'visibility'   => 'public',
            'billing_cycle' => 'one_time',
            'course_id'    => $course->id,
        ]);

        return new JsonResponse(['data' => [
            'product_id' => (int) $product->id,
            'name'       => $product->name,
        ]], 201);
    }
}
