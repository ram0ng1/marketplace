<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\LessonProgress;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\CourseAccess;
use Ramon\Marketplace\Service\ProductOwnership;

class ListMyCoursesController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected CourseAccess $access,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if (! $this->access->coursesEnabled()) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $linkedProductIds = Product::query()->whereNotNull('course_id')->pluck('id')->all();
        $ownedIds = $this->ownership->ownedFromSet($actor, $linkedProductIds);
        $grantedIds = $this->ownership->grantedFromSet($actor, $linkedProductIds);
        $accessibleProductIds = array_values(array_unique(array_merge($ownedIds, $grantedIds)));
        if (empty($accessibleProductIds)) {
            return new JsonResponse(['data' => []]);
        }

        $courseIds = Product::query()
            ->whereIn('id', $accessibleProductIds)
            ->whereNotNull('course_id')
            ->pluck('course_id')
            ->unique()
            ->all();

        $courses = Course::query()->whereIn('id', $courseIds)->where('active', true)->get();

        $completedCounts = LessonProgress::query()
            ->where('user_id', $actor->id)
            ->whereIn('course_id', $courses->pluck('id')->all())
            ->where('completed', true)
            ->selectRaw('course_id, count(*) as done')
            ->groupBy('course_id')
            ->pluck('done', 'course_id');

        // Capa: usa a imagem do curso quando houver; senão cai na imagem do
        // produto vinculado (a "capa" que o admin subiu no produto).
        $productImages = Product::query()
            ->whereIn('id', $accessibleProductIds)
            ->whereNotNull('course_id')
            ->whereNotNull('image')
            ->get(['course_id', 'image'])
            ->groupBy('course_id')
            ->map(fn ($g) => $g->first()->image);

        $data = $courses->map(function (Course $course) use ($completedCounts, $productImages) {
            $total = (int) $course->lesson_count;
            $done = (int) ($completedCounts[$course->id] ?? 0);
            $cover = $course->image ?: null;
            if (! $cover && isset($productImages[$course->id])) {
                $cover = '/assets/marketplace/' . $productImages[$course->id];
            }
            return [
                'id'           => (int) $course->id,
                'title'        => $course->title,
                'slug'         => $course->slug,
                'image'        => $cover,
                'lesson_count' => $total,
                'completed'    => $done,
                'progress'     => $total > 0 ? (int) round($done / $total * 100) : 0,
            ];
        })->values()->all();

        return new JsonResponse(['data' => $data]);
    }
}
