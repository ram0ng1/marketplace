<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\User\Exception\NotAuthenticatedException;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Foundation\Paths;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\PermissionDeniedException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\DownloadLog;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\AssetClaimer;

class DownloadDigitalController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected AssetClaimer $assets,
        protected FilesystemFactory $filesystem,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['orderItem'] ?? null);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) throw new RouteNotFoundException();

        if ((int) $item->order->user_id !== (int) $actor->id) {
            throw new PermissionDeniedException();
        }
        if ($item->order->payment_status !== 'paid') {
            return new JsonResponse(['error' => 'payment_required'], 402);
        }
        if (in_array($item->order->status, ['Cancelled', 'Refunded'], true)) {
            return new JsonResponse(['error' => 'order_cancelled'], 410);
        }
        if ($item->license_revoked_at !== null) {
            return new JsonResponse(['error' => 'license_revoked'], 410);
        }
        if ($item->product_type !== 'digital') {
            return new JsonResponse(['error' => 'not_a_digital_product'], 422);
        }
        if ($item->product?->type === 'service') {
            return new JsonResponse([
                'error'   => 'service_no_download',
                'message' => 'Este é um serviço — não há arquivo pra baixar.',
            ], 403);
        }
        if (! empty($item->product->package_name)) {
            return new JsonResponse([
                'error'   => 'composer_only',
                'message' => 'Este pacote é distribuído apenas via Composer. Use /my/packages para configurar.',
            ], 403);
        }
        $isUnique = (bool) $item->product?->isUniquePerBuyer();
        if (! $isUnique && ! $item->canDownload()) {
            return new JsonResponse(['error' => 'download_limit_reached'], 429);
        }
        $asset = null;
        $filePath = null;
        $filename = null;
        $mime = null;

        if ($isUnique) {
            $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
            if (! $asset) {
                return new JsonResponse([
                    'error'   => 'asset_not_ready',
                    'message' => 'Ingresso ainda não foi reservado. Contate o vendedor.',
                ], 503);
            }
            $storageDir = $this->filesystem->disk('marketplace-private')->path('digital-assets');
            $filePath = $storageDir . '/' . basename($asset->path);
            $filename = $asset->filename;
            $mime = $asset->mime_type ?: 'application/octet-stream';
        } else {
            if (! $item->product?->digital) {
                return new JsonResponse(['error' => 'not_a_digital_product'], 422);
            }
            $storageDir = $this->filesystem->disk('marketplace-private')->path('digital');
            $filePath = $storageDir . '/' . basename($item->product->digital->file_path);
            $filename = $item->product->digital->original_filename ?: basename($filePath);
            $mime = $item->product->digital->mime_type ?: 'application/octet-stream';
        }

        if (! is_file($filePath)) {
            return new JsonResponse(['error' => 'file_missing'], 500);
        }

        $safeFilename = preg_replace('/[\r\n"]+/', '', $filename) ?: 'download';
        $disp = 'attachment; filename="' . $safeFilename . '"; filename*=UTF-8\'\'' . rawurlencode($safeFilename);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new JsonResponse(['error' => 'file_unreadable'], 500);

        $item->increment('download_count');
        DownloadLog::create([
            'order_item_id' => $item->id,
            'user_id'       => $actor->id,
            'ip'            => \Ramon\Marketplace\Service\ClientIp::resolve($request),
            'downloaded_at' => Carbon::now(),
        ]);

        $headers = [
            'Content-Type'           => $mime,
            'Content-Length'         => (string) filesize($filePath),
            'Content-Disposition'    => $disp,
            'Cache-Control'          => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options'        => 'SAMEORIGIN',
            'X-Robots-Tag'           => 'noindex, nofollow',
        ];
        if (strtolower($mime) === 'application/pdf') {
            $headers['Content-Security-Policy'] = 'sandbox';
        }
        return (new Response(new Stream($fh), 200, $headers));
    }
}
