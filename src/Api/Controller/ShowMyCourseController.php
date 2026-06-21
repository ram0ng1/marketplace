<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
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
use Ramon\Marketplace\Service\TicketLinkSigner;

class ShowMyCourseController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected CourseAccess $access,
        protected TicketLinkSigner $signer,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if (! $this->access->coursesEnabled()) throw new RouteNotFoundException();

        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $courseId = (int) ($request->getQueryParams()['id'] ?? 0);
        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        if (! $this->access->canAccess($actor, $course)) {
            throw new PermissionDeniedException();
        }

        $states = $this->access->lessonStates($actor, $course);

        $lessonsById = CourseLesson::query()
            ->where('course_id', $course->id)
            ->get()
            ->keyBy('id');

        $base = rtrim((string) $this->config->url(), '/');

        foreach ($states as &$state) {
            $lesson = $lessonsById->get($state['id']);
            if ($lesson && $lesson->isUpload() && $state['unlocked'] && $lesson->file_path) {
                $signed = $this->signer->signParams('lesson_' . $lesson->id, (int) $lesson->id);
                $state['video_url'] = $base . '/api/marketplace/course-video?' . http_build_query($signed);
                $state['video_mime'] = $lesson->mime_type ?: 'video/mp4';
            }
        }
        unset($state);

        return new JsonResponse(['data' => [
            'id'                 => (int) $course->id,
            'title'              => $course->title,
            'overview'           => $course->overview,
            'intro_video_url'    => $course->intro_video_url,
            'heartbeat_interval' => (int) $course->heartbeat_interval,
            'lessons'            => $states,
        ]]);
    }
}
