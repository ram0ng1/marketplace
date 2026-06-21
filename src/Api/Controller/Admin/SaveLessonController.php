<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;

/**
 * Cria (POST) ou atualiza (PATCH) uma aula de um curso. Em embed exige
 * video_url; em upload o arquivo é enviado depois via
 * UploadLessonVideoController. O contador `lesson_count` do curso é
 * mantido em sincronia.
 */
class SaveLessonController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $courseId = (int) ($params['id'] ?? 0);
        $lessonId = isset($params['lid']) ? (int) $params['lid'] : 0;

        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();

        if ($lessonId > 0) {
            $lesson = CourseLesson::query()->where('course_id', $course->id)->find($lessonId);
            if (! $lesson) throw new RouteNotFoundException();
        } else {
            $lesson = new CourseLesson();
            $lesson->course_id = $course->id;
            $lesson->position = (int) (CourseLesson::where('course_id', $course->id)->max('position') ?? 0) + 1;
        }

        if (array_key_exists('title', $body)) {
            $title = trim((string) $body['title']);
            if ($title === '') return new JsonResponse(['error' => 'title_required'], 422);
            $lesson->title = $title;
        } elseif (! $lesson->exists) {
            return new JsonResponse(['error' => 'title_required'], 422);
        }

        if (array_key_exists('description', $body)) {
            $lesson->description = (string) $body['description'] ?: null;
        }
        if (array_key_exists('position', $body)) {
            $lesson->position = max(0, (int) $body['position']);
        }
        if (array_key_exists('is_preview', $body)) {
            $lesson->is_preview = filter_var($body['is_preview'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('duration_seconds', $body)) {
            $lesson->duration_seconds = max(0, (int) $body['duration_seconds']);
        }

        if (array_key_exists('source', $body)) {
            $source = (string) $body['source'];
            if (! in_array($source, ['embed', 'upload'], true)) {
                return new JsonResponse(['error' => 'invalid_source'], 422);
            }
            $lesson->source = $source;
        }
        if (! $lesson->source) $lesson->source = 'embed';

        if (array_key_exists('video_url', $body)) {
            $lesson->video_url = trim((string) $body['video_url']) ?: null;
        }

        if ($lesson->source === 'embed' && ! $lesson->video_url) {
            return new JsonResponse(['error' => 'video_url_required'], 422);
        }

        $lesson->save();

        $course->lesson_count = (int) CourseLesson::where('course_id', $course->id)->count();
        $course->save();

        return new JsonResponse(['data' => ['id' => (int) $lesson->id]], $lessonId > 0 ? 200 : 201);
    }
}
