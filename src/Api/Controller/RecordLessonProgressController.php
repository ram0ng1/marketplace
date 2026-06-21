<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Service\CourseAccess;

/**
 * Recebe heartbeats de reprodução. Credita apenas avanços contínuos
 * (anti-seek) e devolve o código de desbloqueio quando a aula é
 * concluída — código que o comprador usa para abrir a próxima aula.
 */
class RecordLessonProgressController implements RequestHandlerInterface
{
    public function __construct(
        protected CourseAccess $access,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $params = $request->getQueryParams();
        $courseId = (int) ($params['id'] ?? 0);
        $lessonId = (int) ($params['lid'] ?? 0);

        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();
        if (! $this->access->canAccess($actor, $course)) {
            throw new PermissionDeniedException();
        }

        $lesson = CourseLesson::query()
            ->where('course_id', $course->id)
            ->with('course')
            ->find($lessonId);
        if (! $lesson) throw new RouteNotFoundException();

        if (! $this->access->isLessonUnlocked($actor, $lesson)) {
            return new JsonResponse(['error' => 'lesson_locked'], 403);
        }

        $body = (array) $request->getParsedBody();
        $position = (int) ($body['position'] ?? 0);

        $progress = $this->access->recordProgress($actor, $lesson, $position);

        return new JsonResponse(['data' => [
            'completed'       => (bool) $progress->completed,
            'watched_seconds' => (int) $progress->watched_seconds,
            'unlock_code'     => $progress->completed ? $progress->unlock_code : null,
        ]]);
    }
}
