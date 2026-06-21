<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Service\CourseAccess;
use Ramon\Marketplace\Service\TicketLinkSigner;
use Ramon\Marketplace\Service\VideoCipher;

/**
 * Faz streaming do vídeo self-hosted de uma aula a partir de um link
 * assinado (token bindado ao id da aula). Suporta HTTP Range para
 * permitir seek no <video>. Diferente do download de ingresso, NÃO usa
 * chave de uso único — players emitem muitas requisições de range.
 *
 * Aulas não-preview de um curso exigem SEMPRE actor autenticado com
 * acesso ao curso e à aula liberada: o link assinado tem TTL curto mas é
 * bearer (não amarrado ao usuário), então sozinho não pode liberar
 * conteúdo pago a visitante. Aulas marcadas como preview ficam públicas
 * por design.
 */
class DownloadLessonVideoController implements RequestHandlerInterface
{
    /** Tamanho máximo servido por requisição de range aberta. */
    protected const MAX_CHUNK = 8 * 1024 * 1024;

    protected const SUBDIR = 'course-videos';

    public function __construct(
        protected TicketLinkSigner $signer,
        protected FilesystemFactory $filesystem,
        protected CourseAccess $access,
        protected VideoCipher $cipher,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $params = $request->getQueryParams();
        $token = (string) ($params['token'] ?? '');
        $expires = (int) ($params['expires'] ?? 0);
        $sig = (string) ($params['sig'] ?? '');

        if (! preg_match('/^lesson_(\d+)$/', $token, $m) || $expires <= 0 || $sig === '') {
            throw new RouteNotFoundException();
        }
        $lessonId = (int) $m[1];

        if (! $this->signer->verify($token, $expires, $sig, $lessonId)) {
            throw new RouteNotFoundException();
        }

        $lesson = CourseLesson::query()->with('course')->find($lessonId);
        if (! $lesson || ! $lesson->isUpload() || ! $lesson->file_path) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);
        if ($lesson->course && ! $lesson->is_preview) {
            if ($actor->isGuest()
                || ! $this->access->canAccess($actor, $lesson->course)
                || ! $this->access->isLessonUnlocked($actor, $lesson)) {
                throw new RouteNotFoundException();
            }
        }

        $disk = $this->filesystem->disk('marketplace-private');
        $relative = self::SUBDIR . '/' . basename($lesson->file_path);
        if (! $disk->exists($relative)) {
            throw new RouteNotFoundException();
        }

        $absolute = $disk->path($relative);
        $encMeta = $this->cipher->readHeader($absolute);
        $fileSize = $encMeta !== null ? $encMeta[1] : (int) $disk->size($relative);
        $mime = $lesson->mime_type === 'video/webm' ? 'video/webm' : 'video/mp4';

        $baseHeaders = [
            'Content-Type'           => $mime,
            'Accept-Ranges'          => 'bytes',
            'Cache-Control'          => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'X-Robots-Tag'           => 'noindex, nofollow',
        ];

        $range = $request->getHeaderLine('Range');
        if ($range === '' || $fileSize <= 0) {
            if ($encMeta !== null) {
                $stream = new Stream('php://temp', 'wb+');
                for ($off = 0; $off < $fileSize; $off += self::MAX_CHUNK) {
                    $stream->write($this->cipher->decryptRange($absolute, $encMeta, $off, self::MAX_CHUNK));
                }
                $stream->rewind();
                return new Response($stream, 200, $baseHeaders + ['Content-Length' => (string) $fileSize]);
            }
            $fh = $disk->readStream($relative);
            if (! is_resource($fh)) throw new RouteNotFoundException();
            return new Response(
                new Stream($fh),
                200,
                $baseHeaders + ['Content-Length' => (string) $fileSize]
            );
        }

        if (! preg_match('/^bytes=(\d*)-(\d*)$/', $range, $rm)) {
            return new Response(new Stream('php://temp', 'r'), 416, $baseHeaders + [
                'Content-Range' => 'bytes */' . $fileSize,
            ]);
        }

        $start = $rm[1] === '' ? 0 : (int) $rm[1];
        $end = $rm[2] === '' ? $fileSize - 1 : (int) $rm[2];
        if ($end > $fileSize - 1) $end = $fileSize - 1;
        if ($start > $end || $start < 0) {
            return new Response(new Stream('php://temp', 'r'), 416, $baseHeaders + [
                'Content-Range' => 'bytes */' . $fileSize,
            ]);
        }
        if ($end - $start + 1 > self::MAX_CHUNK) {
            $end = $start + self::MAX_CHUNK - 1;
        }
        $length = $end - $start + 1;

        if ($encMeta !== null) {
            $bytes = $this->cipher->decryptRange($absolute, $encMeta, $start, $length);
        } else {
            $handle = @fopen($absolute, 'rb');
            if ($handle === false) throw new RouteNotFoundException();
            fseek($handle, $start);
            $bytes = fread($handle, $length) ?: '';
            fclose($handle);
        }

        $stream = new Stream('php://temp', 'wb+');
        $stream->write($bytes);
        $stream->rewind();

        return new Response($stream, 206, $baseHeaders + [
            'Content-Length' => (string) strlen($bytes),
            'Content-Range'  => 'bytes ' . $start . '-' . $end . '/' . $fileSize,
        ]);
    }
}
