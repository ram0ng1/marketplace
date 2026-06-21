<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Support\Str;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;

/**
 * Cria (POST) ou atualiza (PATCH /{id}) um curso. O curso é
 * independente do catálogo; a venda é configurada depois ligando um
 * produto a ele (Product.course_id).
 */
class SaveCourseController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $courseId = (int) ($request->getQueryParams()['id'] ?? 0);
        $body = (array) $request->getParsedBody();

        if ($courseId > 0) {
            $course = Course::find($courseId);
            if (! $course) throw new RouteNotFoundException();
        } else {
            $course = new Course();
        }

        if (array_key_exists('title', $body)) {
            $title = trim((string) $body['title']);
            if ($title === '') return new JsonResponse(['error' => 'title_required'], 422);
            $course->title = $title;
        } elseif (! $course->exists) {
            return new JsonResponse(['error' => 'title_required'], 422);
        }

        if (array_key_exists('slug', $body) || ! $course->exists) {
            $raw = trim((string) ($body['slug'] ?? $course->title));
            $slug = Str::slug($raw);
            if ($slug !== '' && Course::where('slug', $slug)->where('id', '!=', $course->id ?? 0)->exists()) {
                $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
            }
            $course->slug = $slug ?: null;
        }

        if (array_key_exists('overview', $body)) {
            $course->overview = (string) $body['overview'] ?: null;
        }
        if (array_key_exists('intro_video_url', $body)) {
            $course->intro_video_url = trim((string) $body['intro_video_url']) ?: null;
        }
        if (array_key_exists('image', $body)) {
            $course->image = trim((string) $body['image']) ?: null;
        }
        if (array_key_exists('active', $body)) {
            $course->active = filter_var($body['active'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('unlock_threshold_pct', $body)) {
            $course->unlock_threshold_pct = max(1, min(100, (int) $body['unlock_threshold_pct']));
        }
        if (array_key_exists('heartbeat_interval', $body)) {
            $course->heartbeat_interval = max(1, min(120, (int) $body['heartbeat_interval']));
        }

        $course->save();

        return new JsonResponse(['data' => ['id' => (int) $course->id]], $courseId > 0 ? 200 : 201);
    }
}
