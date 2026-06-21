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
 * Valida o código que abre a aula `{lid}`. O código aceito é o gerado na
 * conclusão da aula anterior, para ESTE comprador. Sucesso confirma o
 * desbloqueio (derivado da conclusão anterior); o cliente recarrega o
 * estado para receber a URL de vídeo.
 */
class UnlockLessonController implements RequestHandlerInterface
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

        $lesson = CourseLesson::query()->where('course_id', $course->id)->find($lessonId);
        if (! $lesson) throw new RouteNotFoundException();

        $body = (array) $request->getParsedBody();
        $code = (string) ($body['code'] ?? '');

        if (! $this->access->validateUnlock($actor, $lesson, $code)) {
            return new JsonResponse(['error' => 'invalid_unlock_code'], 422);
        }

        return new JsonResponse(['data' => ['unlocked' => true]]);
    }
}
