<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Carbon\Carbon;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ZipPostProcessor;

class UploadDigitalFileController extends AbstractAdminController
{
    public function __construct(
        protected Paths $paths,
        protected ZipPostProcessor $zipProcessor,
        protected LoggerInterface $logger,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? null);
        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();
        if ($product->type !== 'digital') {
            return new JsonResponse(['error' => 'product_not_digital'], 422);
        }

        $files = $request->getUploadedFiles();
        /** @var UploadedFileInterface|null $file */
        $file = $files['file'] ?? null;
        if (! $file) return new JsonResponse(['error' => 'no_file'], 422);

        $body = (array) $request->getParsedBody();
        $limit = (int) ($body['download_limit'] ?? 5);
        $version = trim((string) ($body['version'] ?? ''));
        $changelog = (string) ($body['changelog'] ?? '');

        $dir = $this->paths->storage . '/marketplace/digital';
        if (! is_dir($dir)) mkdir($dir, 0775, true);

        $original = $file->getClientFilename() ?: 'file.bin';
        $ext = pathinfo($original, PATHINFO_EXTENSION) ?: 'bin';
        $stored = 'dl_' . $product->id . '_' . bin2hex(random_bytes(6)) . '.' . strtolower($ext);

        // Detecta MIME REAL via magic bytes ANTES do move (o stream da temp
        // file não fica disponível depois). `getClientMediaType()` vem do
        // header e é forjável.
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
        $mimeToStore = $detectedMime ?: 'application/octet-stream';

        $file->moveTo($dir . '/' . $stored);
        $fullPath = $dir . '/' . $stored;

        // Pós-processa TODO ZIP: normaliza paths, remove fontes/dev tooling
        // (js/src, node_modules, .git, *.map, etc.), ofusca PHP e — quando
        // for extensão Composer (package_name setado) — INJETA o validador
        // de licença automaticamente. Passa `package_name` pro stub gerar
        // namespace único + identificar o pacote no /license/check.
        // Sem package_name (snippets, themes, ZIPs avulsos): faz só o
        // limpeza/ofuscação, sem injeção de licença.
        $processing = ['normalized' => false, 'obfuscated_count' => 0, 'license_injected' => false];
        if (strtolower($ext) === 'zip') {
            try {
                $processing = $this->zipProcessor->process(
                    $fullPath,
                    true,
                    $product->package_name ?: null,
                    $product->isSaas()
                );
            } catch (\Throwable $e) {
                $this->logger->warning('[marketplace] zip post-process failed: ' . $e->getMessage());
            }
        }

        $payload = [
            'file_path'        => $stored,
            'original_filename'=> $original,
            'file_size'        => (int) filesize($fullPath),
            'mime_type'        => $mimeToStore,
            'download_limit'   => max(0, $limit),
        ];
        if ($version !== '') {
            $payload['version'] = $version;
            $payload['version_updated_at'] = Carbon::now();
        }
        if ($changelog !== '') {
            $payload['changelog'] = $changelog;
        }

        $digital = DigitalProduct::updateOrCreate(
            ['product_id' => $product->id],
            $payload
        );

        // Histórico: grava essa versão no repositório de versões para que
        // o Composer possa oferecer múltiplas versões.
        if ($version !== '' && $product->package_name) {
            DigitalVersion::updateOrCreate(
                ['product_id' => $product->id, 'version' => $version],
                [
                    'file_path'        => $stored,
                    'original_filename'=> $original,
                    'file_size'        => (int) filesize($fullPath),
                    'mime_type'        => $mimeToStore,
                    'changelog'        => $changelog ?: null,
                    'released_at'      => Carbon::now(),
                ]
            );
        }

        return new JsonResponse(['data' => [
            'file_path'       => $digital->file_path,
            'original'        => $digital->original_filename,
            'size'            => $digital->file_size,
            'download_limit'  => $digital->download_limit,
            'version'         => $digital->version,
            'processing'      => $processing,
        ]]);
    }
}
