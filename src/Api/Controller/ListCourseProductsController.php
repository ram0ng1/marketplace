<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ProductOwnership;

/**
 * Vitrine pública de cursos (área "loja" só para cursos). Lista produtos
 * do tipo `course` ativos e públicos, com a flag de posse e o id do
 * curso vinculado para o card linkar ao player quando já comprado.
 */
class ListCourseProductsController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if (! (bool) $this->settings->get('marketplace.course_enabled', '1')) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);

        $search = trim((string) ($request->getQueryParams()['search'] ?? ''));

        $query = Product::query()
            ->where('type', 'course')
            ->where('active', true)
            ->where('visibility', '!=', Product::VISIBILITY_PRIVATE)
            ->with('linkedCourse')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where('name', 'like', '%' . $search . '%');
        }

        $products = $query->get();

        $owned = [];
        if (! $actor->isGuest() && $products->isNotEmpty()) {
            $owned = array_flip($this->ownership->ownedFromSet($actor, $products->pluck('id')->all()));
        }

        $courseIds = $products->pluck('course_id')->filter()->unique()->all();
        $lessonCounts = Course::query()
            ->whereIn('id', $courseIds)
            ->pluck('lesson_count', 'id');

        $data = $products->map(fn (Product $p) => [
            'id'            => (int) $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'image'         => $p->image,
            'price'         => (float) $p->price,
            'description'   => $p->description,
            'billing_cycle' => $p->billing_cycle ?? 'one_time',
            'price_yearly'  => $p->hasDualBilling() ? (float) $p->price_yearly : null,
            'already_owned' => isset($owned[$p->id]),
            'course_id'     => $p->course_id ? (int) $p->course_id : null,
            'lesson_count'  => $p->course_id ? (int) ($lessonCounts[$p->course_id] ?? 0) : 0,
        ])->values()->all();

        return new JsonResponse(['data' => $data]);
    }
}
