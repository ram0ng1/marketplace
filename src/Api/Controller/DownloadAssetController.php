<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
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
use Ramon\Marketplace\Service\ClientIp;
use Ramon\Marketplace\Service\TicketLinkSigner;

class DownloadAssetController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected TicketLinkSigner $signer,
        protected CacheRepository $cache,
        protected FilesystemFactory $filesystem,
        protected ClientIp $clientIp,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $params  = $request->getQueryParams();
        $token   = (string) ($params['token']   ?? '');
        $expires = (int)    ($params['expires'] ?? 0);
        $sig     = (string) ($params['sig']     ?? '');

        if (! preg_match('/^[a-f0-9]{32,128}$/', $token) || $expires <= 0 || $sig === '') {
            throw new RouteNotFoundException();
        }

        $usedKey = 'mp.asset.used.' . substr($sig, 0, 64);
        if ($this->cache->has($usedKey)) {
            return new JsonResponse([
                'error'   => 'link_used',
                'message' => 'Esse link já foi usado. Volte ao seu ingresso pra gerar um novo.',
            ], 410);
        }

        $asset = DigitalAsset::where('download_token', $token)
            ->whereNotNull('claimed_by_order_item_id')
            ->first();
        if (! $asset) throw new RouteNotFoundException();

        if (! $this->signer->verify($token, $expires, $sig, (int) $asset->id)) {
            return new JsonResponse([
                'error'   => 'link_expired',
                'message' => 'Esse link expirou ou é inválido. Volte ao seu ingresso pra gerar um novo.',
            ], 410);
        }

        $orderItem = OrderItem::with('order')->find($asset->claimed_by_order_item_id);
        if (! $orderItem || ! $orderItem->order) {
            throw new RouteNotFoundException();
        }
        if (in_array($orderItem->order->status, ['Cancelled', 'Refunded'], true)
            || $orderItem->order->payment_status !== 'paid'
            || $orderItem->license_revoked_at !== null) {
            return new JsonResponse([
                'error'   => 'access_revoked',
                'message' => 'Esse ingresso foi revogado.',
            ], 410);
        }

        $disk = $this->filesystem->disk('marketplace-private');
        $relative = 'digital-assets/' . basename($asset->path);
        if (! $disk->exists($relative)) {
            return new JsonResponse(['error' => 'file_missing'], 500);
        }

        // Reserva atômica do link single-use ANTES de servir/logar: add (SETNX
        // com TTL) garante que só uma requisição concorrente vence. O has() no
        // topo é fast-path do caso comum (clique repetido minutos depois); a
        // corrida real de duas requisições paralelas passava por ele e ambas
        // serviam o arquivo.
        $ttl = max(60, $expires - time());
        if (! $this->cache->add($usedKey, 1, $ttl)) {
            return new JsonResponse([
                'error'   => 'link_used',
                'message' => 'Esse link já foi usado. Volte ao seu ingresso pra gerar um novo.',
            ], 410);
        }

        DownloadLog::create([
            'order_item_id' => $asset->claimed_by_order_item_id,
            'user_id'       => null,
            'ip'            => $this->clientIp->forRequest($request),
            'downloaded_at' => Carbon::now(),
        ]);

        $filename = $asset->filename ?: 'ticket.bin';
        $mime = self::sanitizeMime($asset->mime_type);

        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'ticket';
        $disp = 'inline; filename="' . $safe . '"; filename*=UTF-8\'\'' . rawurlencode($safe);

        $fh = $disk->readStream($relative);
        if (! is_resource($fh)) return new JsonResponse(['error' => 'file_unreadable'], 500);

        $headers = [
            'Content-Type'           => $mime,
            'Content-Length'         => (string) $disk->size($relative),
            'Content-Disposition'    => $disp,
            'Cache-Control'          => 'private, no-store',
            'X-Robots-Tag'           => 'noindex, nofollow',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options'        => 'SAMEORIGIN',
        ];
        if (strtolower($mime) === 'application/pdf') {
            $headers['Content-Security-Policy'] = 'sandbox';
        }
        return (new Response(new Stream($fh), 200, $headers));
    }

    protected static function sanitizeMime(?string $mime): string
    {
        $mime = strtolower(trim((string) $mime));
        $safe = [
            'application/pdf', 'application/zip', 'application/x-zip-compressed',
            'application/octet-stream', 'application/json', 'application/xml',
            'image/png', 'image/jpeg', 'image/webp', 'image/gif',
            'text/plain', 'text/csv',
            'audio/mpeg', 'audio/wav', 'audio/ogg',
            'video/mp4', 'video/webm',
        ];
        return in_array($mime, $safe, true) ? $mime : 'application/octet-stream';
    }
}
