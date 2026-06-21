<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Product;

/**
 * Remove um curso. Desfaz os vínculos de produtos (course_id = null),
 * apaga os arquivos de vídeo self-hosted das aulas e deleta o curso —
 * as aulas e o progresso saem via FK cascade.
 */
class DeleteCourseController extends AbstractAdminController
{
    public function __construct(
        protected FilesystemFactory $filesystem,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $courseId = (int) ($request->getQueryParams()['id'] ?? 0);
        $course = Course::find($courseId);
        if (! $course) throw new RouteNotFoundException();

        Product::query()->where('course_id', $course->id)->update(['course_id' => null]);

        $disk = $this->filesystem->disk('marketplace-private');
        $uploads = CourseLesson::query()
            ->where('course_id', $course->id)
            ->where('source', 'upload')
            ->whereNotNull('file_path')
            ->pluck('file_path');

        foreach ($uploads as $path) {
            try {
                $relative = 'course-videos/' . basename((string) $path);
                if ($disk->exists($relative)) $disk->delete($relative);
            } catch (\Throwable) {
                /* arquivo já ausente */
            }
        }

        $course->delete();

        return new EmptyResponse(204);
    }
}
