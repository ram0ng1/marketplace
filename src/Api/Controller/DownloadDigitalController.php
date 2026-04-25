<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\PermissionDeniedException;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DownloadLog;
use Ramon\Marketplace\OrderItem;

class DownloadDigitalController implements RequestHandlerInterface
{
    public function __construct(protected Paths $paths) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['orderItem'] ?? null);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) throw new RouteNotFoundException();

        if ($item->order->user_id !== $actor->id) {
            throw new PermissionDeniedException();
        }
        if ($item->order->payment_status !== 'paid') {
            return new JsonResponse(['error' => 'payment_required'], 402);
        }
        if ($item->product_type !== 'digital' || ! $item->product?->digital) {
            return new JsonResponse(['error' => 'not_a_digital_product'], 422);
        }
        // Serviço (SaaS, API, consultoria…) não libera arquivo.
        if ($item->product?->type === 'service') {
            return new JsonResponse([
                'error'   => 'service_no_download',
                'message' => 'Este é um serviço — não há arquivo pra baixar.',
            ], 403);
        }
        // Anti-pirataria: pacotes Composer NÃO são servidos por download ZIP
        // direto — o cliente precisa obter via `composer require`, que passa
        // pelo ComposerDownloadController (obfuscado, com auth token, log).
        if (! empty($item->product->package_name)) {
            return new JsonResponse([
                'error'   => 'composer_only',
                'message' => 'Este pacote é distribuído apenas via Composer. Use /my/packages para configurar.',
            ], 403);
        }
        if (! $item->canDownload()) {
            return new JsonResponse(['error' => 'download_limit_reached'], 429);
        }

        $storageDir = $this->paths->storage . '/marketplace/digital';
        $filePath = $storageDir . '/' . basename($item->product->digital->file_path);
        if (! is_file($filePath)) {
            return new JsonResponse(['error' => 'file_missing'], 500);
        }

        $item->increment('download_count');
        DownloadLog::create([
            'order_item_id' => $item->id,
            'user_id'       => $actor->id,
            'ip'            => $request->getServerParams()['REMOTE_ADDR'] ?? null,
            'downloaded_at' => Carbon::now(),
        ]);

        $filename = $item->product->digital->original_filename ?: basename($filePath);
        $mime = $item->product->digital->mime_type ?: 'application/octet-stream';

        // Sanitização do filename — remove CR/LF (header injection) e
        // aspas (quebram o atributo quoted). Caracteres não-ASCII são
        // preservados via filename* (RFC 6266) pra suportar acentos.
        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'download';
        $disp = 'attachment; filename="' . $safe . '"; filename*=UTF-8\'\'' . rawurlencode($filename);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new JsonResponse(['error' => 'file_unreadable'], 500);
        return (new Response(new Stream($fh), 200, [
            'Content-Type'        => $mime,
            'Content-Length'      => (string) filesize($filePath),
            'Content-Disposition' => $disp,
            'Cache-Control'       => 'private, no-store',
        ]));
    }
}
