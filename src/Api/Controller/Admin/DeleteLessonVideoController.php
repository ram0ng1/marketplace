<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;

/**
 * Remove o vídeo self-hosted de uma aula sem apagar a aula em si: deleta o
 * arquivo (cifrado) do disco privado e zera os campos de mídia. A aula volta
 * a ficar sem vídeo, pronta para um novo upload ou para virar embed.
 */
class DeleteLessonVideoController extends AbstractAdminController
{
    protected const SUBDIR = 'course-videos';

    public function __construct(
        protected FilesystemFactory $filesystem,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $courseId = (int) ($params['id'] ?? 0);
        $lessonId = (int) ($params['lid'] ?? 0);

        $course = Course::query()->find($courseId);
        if (! $course) throw new RouteNotFoundException();

        $lesson = CourseLesson::query()->where('course_id', $course->id)->find($lessonId);
        if (! $lesson) throw new RouteNotFoundException();

        if ($lesson->file_path) {
            try {
                $relative = self::SUBDIR . '/' . basename($lesson->file_path);
                $disk = $this->filesystem->disk('marketplace-private');
                if ($disk->exists($relative)) $disk->delete($relative);
            } catch (\Throwable) {
                /* arquivo já ausente — segue zerando os campos */
            }
        }

        $lesson->file_path = null;
        $lesson->original_filename = null;
        $lesson->file_size = 0;
        $lesson->mime_type = null;
        $lesson->save();

        return new JsonResponse(['data' => ['id' => (int) $lesson->id, 'file_path' => null]]);
    }
}
