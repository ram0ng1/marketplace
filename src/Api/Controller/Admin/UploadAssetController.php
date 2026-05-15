<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\Product;

/**
 * Admin envia 1+ arquivos pro pool unique_per_buyer de um produto. Aceita
 * `files[]` (multipart). Cada arquivo vira 1 DigitalAsset disponível.
 */
class UploadAssetController extends AbstractAdminController
{
    /** Cap por arquivo individual. 100MB cobre 99% dos assets (códigos,
     * PDFs, áudios curtos). Acima disso usar storage externo. */
    protected const MAX_BYTES_PER_FILE = 100 * 1024 * 1024;

    /** Cap agregado por request — evita um POST com 50 arquivos OOMar o worker. */
    protected const MAX_BYTES_TOTAL = 500 * 1024 * 1024;

    /** Máximo de arquivos por request. */
    protected const MAX_FILES = 50;

    /** MIMEs que o DownloadAssetController.sanitizeMime aceita refletir como
     * Content-Type. Tudo fora vira octet-stream — preserva safety mesmo
     * com finfo retornando algo exótico. */
    protected const SAFE_MIMES = [
        'application/pdf', 'application/zip', 'application/x-zip-compressed',
        'application/octet-stream', 'application/json', 'application/xml',
        'image/png', 'image/jpeg', 'image/webp', 'image/gif',
        'text/plain', 'text/csv',
        'audio/mpeg', 'audio/wav', 'audio/ogg',
        'video/mp4', 'video/webm',
    ];

    public function __construct(
        protected Paths $paths,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        $files = $request->getUploadedFiles();
        $list = [];
        if (isset($files['files'])) {
            $list = is_array($files['files']) ? $files['files'] : [$files['files']];
        } elseif (isset($files['file'])) {
            $list = [$files['file']];
        }
        if (empty($list)) {
            return new JsonResponse(['error' => 'no_files'], 422);
        }
        if (count($list) > self::MAX_FILES) {
            return new JsonResponse(['error' => 'too_many_files', 'max' => self::MAX_FILES], 422);
        }

        // Soma defensiva — bloqueia 50 arquivos de 99MB cada (4.95GB total).
        $totalBytes = 0;
        foreach ($list as $f) {
            if ($f instanceof UploadedFileInterface) {
                $sz = $f->getSize();
                if ($sz !== null && $sz > 0) $totalBytes += $sz;
            }
        }
        if ($totalBytes > self::MAX_BYTES_TOTAL) {
            return new JsonResponse(['error' => 'total_too_large', 'max' => self::MAX_BYTES_TOTAL], 413);
        }

        $dir = $this->paths->storage . '/marketplace/digital-assets';
        // 0755 (não 0775) — sem group-write em shared hosting.
        if (! is_dir($dir)) mkdir($dir, 0755, true);

        $created = 0;
        $errors = [];
        foreach ($list as $file) {
            if (! $file instanceof UploadedFileInterface) continue;
            if ($file->getError() !== UPLOAD_ERR_OK) {
                $errors[] = ['filename' => $file->getClientFilename(), 'code' => $file->getError()];
                continue;
            }

            // Tamanho null-aware. PSR-7 permite getSize() = null em chunked
            // sem Content-Length; sem este check, sobe sem cap.
            $size = $file->getSize();
            if ($size === null || $size <= 0 || $size > self::MAX_BYTES_PER_FILE) {
                $errors[] = ['filename' => $file->getClientFilename(), 'error' => 'file_too_large'];
                continue;
            }

            $original = $file->getClientFilename() ?: 'asset.bin';
            $ext = strtolower(pathinfo($original, PATHINFO_EXTENSION) ?: 'bin');
            // Sanitiza extensão — só letras/dígitos.
            if (! preg_match('/\A[a-z0-9]{1,10}\z/', $ext)) {
                $errors[] = ['filename' => $original, 'error' => 'bad_extension'];
                continue;
            }
            $stored = 'a_' . $product->id . '_' . bin2hex(random_bytes(8)) . '.' . $ext;

            // Detecta MIME REAL via magic bytes — o `getClientMediaType()` vem
            // do header do cliente e é forjável (.php renomeado pra .zip com
            // Content-Type: application/zip). DownloadAssetController reusa
            // esse MIME no Content-Type, então MIME mentiroso pode virar RCE
            // em servidor mal configurado.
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
            // Normaliza pra MIME seguro — se finfo devolveu algo fora da
            // SAFE_MIMES, persiste 'application/octet-stream' (download
            // genérico no client; browser não interpreta como HTML/JS/SVG).
            $mimeToStore = ($detectedMime !== null
                && in_array(strtolower($detectedMime), self::SAFE_MIMES, true))
                ? strtolower($detectedMime)
                : 'application/octet-stream';

            try {
                $file->moveTo($dir . '/' . $stored);
                @chmod($dir . '/' . $stored, 0640);
            } catch (\Throwable $e) {
                // Não vaza paths/permissões pro cliente. Só log.
                $this->logger->warning('[marketplace] asset upload moveTo failed: ' . $e->getMessage());
                $errors[] = ['filename' => $original, 'error' => 'move_failed'];
                continue;
            }
            DigitalAsset::create([
                'product_id' => $product->id,
                'filename'   => $original,
                'path'       => $stored,
                'file_size'  => (int) filesize($dir . '/' . $stored),
                'mime_type'  => $mimeToStore,
            ]);
            $created++;
        }

        // Liga o flag no produto se ainda não estiver — pois o admin só
        // sobe arquivos pro pool quando quer esse comportamento.
        if ($created > 0 && ! $product->unique_per_buyer) {
            $product->unique_per_buyer = true;
            $product->save();
        }

        return new JsonResponse(['data' => [
            'uploaded'  => $created,
            'errors'    => $errors,
            'available' => $product->availableAssetsCount(),
        ]]);
    }
}
