<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;

class DeleteLessonController extends AbstractAdminController
{
    public function __construct(
        protected FilesystemFactory $filesystem,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $courseId = (int) ($params['id'] ?? 0);
        $lessonId = (int) ($params['lid'] ?? 0);

        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        $lesson = CourseLesson::query()->where('course_id', $course->id)->find($lessonId);
        if (! $lesson) throw new RouteNotFoundException();

        if ($lesson->isUpload() && $lesson->file_path) {
            try {
                $disk = $this->filesystem->disk('marketplace-private');
                $relative = 'course-videos/' . basename($lesson->file_path);
                if ($disk->exists($relative)) $disk->delete($relative);
            } catch (\Throwable) {
                /* arquivo já ausente — segue com a remoção do registro */
            }
        }

        $lesson->delete();

        $course->lesson_count = (int) CourseLesson::where('course_id', $course->id)->count();
        $course->save();

        return new EmptyResponse(204);
    }
}
