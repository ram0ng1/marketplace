<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Product;

class ShowCourseAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $courseId = (int) ($request->getQueryParams()['id'] ?? 0);
        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        $lessons = CourseLesson::query()
            ->where('course_id', $course->id)
            ->orderBy('position')
            ->get()
            ->map(fn (CourseLesson $l) => [
                'id'                => (int) $l->id,
                'title'             => $l->title,
                'description'       => $l->description,
                'position'          => (int) $l->position,
                'source'            => $l->source,
                'video_url'         => $l->video_url,
                'original_filename' => $l->original_filename,
                'file_size'         => (int) $l->file_size,
                'has_file'          => $l->file_path !== null,
                'duration_seconds'  => (int) $l->duration_seconds,
                'is_preview'        => (bool) $l->is_preview,
            ])->all();

        $products = Product::query()
            ->where('course_id', $course->id)
            ->get(['id', 'name'])
            ->map(fn (Product $p) => ['id' => (int) $p->id, 'name' => $p->name])
            ->all();

        return new JsonResponse(['data' => [
            'id'                   => (int) $course->id,
            'title'                => $course->title,
            'slug'                 => $course->slug,
            'overview'             => $course->overview,
            'intro_video_url'      => $course->intro_video_url,
            'image'                => $course->image,
            'active'               => (bool) $course->active,
            'unlock_threshold_pct' => (int) $course->unlock_threshold_pct,
            'heartbeat_interval'   => (int) $course->heartbeat_interval,
            'lessons'              => $lessons,
            'products'             => $products,
        ]]);
    }
}
