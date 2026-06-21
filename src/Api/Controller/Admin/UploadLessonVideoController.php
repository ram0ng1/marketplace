<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Service\VideoCipher;

/**
 * Recebe o vídeo self-hosted de uma aula `upload` e armazena no disco
 * privado sob `course-videos/`. Só mp4/webm são aceitos — os únicos
 * formatos com suporte amplo em <video> e já presentes no allowlist de
 * MIME do streaming assinado.
 */
class UploadLessonVideoController extends AbstractAdminController
{
    /** Teto por arquivo de vídeo. */
    protected const MAX_BYTES = 1024 * 1024 * 1024;

    protected const SUBDIR = 'course-videos';

    protected const ALLOWED_EXTS = ['mp4', 'webm'];

    protected const ALLOWED_MIME = ['video/mp4', 'video/webm'];

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected LoggerInterface $logger,
        protected VideoCipher $cipher,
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

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file || $file->getError() !== UPLOAD_ERR_OK) {
            return new JsonResponse(['error' => 'no_file'], 422);
        }

        $size = $file->getSize();
        if ($size === null || $size <= 0 || $size > self::MAX_BYTES) {
            return new JsonResponse(['error' => 'file_too_large', 'max' => self::MAX_BYTES], 413);
        }

        $original = $file->getClientFilename() ?: 'lesson.mp4';
        $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: '');
        if (! in_array($ext, self::ALLOWED_EXTS, true)) {
            return new JsonResponse(['error' => 'invalid_extension', 'ext' => $ext], 422);
        }

        $detectedMime = null;
        try {
            $stream = $file->getStream();
            $stream->rewind();
            $head = $stream->read(8192);
            $stream->rewind();
            $detectedMime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($head) ?: null;
        } catch (\Throwable) {
            $detectedMime = null;
        }

        $mime = is_string($detectedMime) && in_array(strtolower($detectedMime), self::ALLOWED_MIME, true)
            ? strtolower($detectedMime)
            : ($ext === 'webm' ? 'video/webm' : 'video/mp4');

        $stored = 'lv_' . $course->id . '_' . $lesson->id . '_' . bin2hex(random_bytes(8)) . '.' . $ext;

        $disk = $this->filesystem->disk('marketplace-private');

        if ($lesson->file_path) {
            try {
                $old = self::SUBDIR . '/' . basename($lesson->file_path);
                if ($disk->exists($old)) $disk->delete($old);
            } catch (\Throwable) {
                /* arquivo antigo já ausente */
            }
        }

        $relative = self::SUBDIR . '/' . $stored;
        $encrypted = false;
        if ($this->cipher->available()) {
            try {
                $disk->put($relative, '');
                $src = $file->getStream();
                $src->rewind();
                $handle = $src->detach();
                if (is_resource($handle)) {
                    $this->cipher->encryptStreamToFile($handle, $disk->path($relative));
                    fclose($handle);
                    $encrypted = true;
                }
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] falha ao cifrar vídeo, gravando em claro: ' . $e->getMessage());
                $encrypted = false;
            }
        }
        if (! $encrypted) {
            $disk->put($relative, $file->getStream());
        }
        $storedSize = (int) ($disk->size($relative) ?: 0);

        $lesson->source = 'upload';
        $lesson->file_path = $stored;
        $lesson->original_filename = $original;
        $lesson->file_size = $storedSize;
        $lesson->mime_type = $mime;
        $lesson->video_url = null;

        $body = (array) $request->getParsedBody();
        if (array_key_exists('duration_seconds', $body)) {
            $lesson->duration_seconds = max(0, (int) $body['duration_seconds']);
        }

        $lesson->save();

        return new JsonResponse(['data' => [
            'id'                => (int) $lesson->id,
            'original_filename' => $lesson->original_filename,
            'file_size'         => $lesson->file_size,
            'mime_type'         => $lesson->mime_type,
        ]]);
    }
}
