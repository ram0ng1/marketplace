<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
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

/**
 * Download de asset via magic-link (token único). Usado pra ingressos /
 * códigos / chaves serial onde o ingresso é a posse do link em si — você
 * vê o QR, scanneia, e cai aqui sem precisar logar.
 *
 * Características:
 *  - SEM auth de sessão Flarum (token = autenticação por posse)
 *  - SEM download_count / download_limit (pool é unlimited per buyer)
 *  - Loga cada download pra auditoria (DownloadLog vinculada ao order_item)
 *  - Token aleatório de 64 chars hex — inadivinhável
 *  - Asset revogado (refund/cancel) → token = null → 404
 *  - SINGLE-SHOT por assinatura: cada URL assinada serve UM download
 *    (F-005). Se alguém tirar print do QR, o atacante consegue baixar
 *    no máximo uma vez DENTRO da TTL — e a vítima legítima que não
 *    baixou ainda vê 410 e abre /my/ticket pra gerar URL nova. A chave
 *    é a assinatura (`sig`), não o token, pra permitir que o dono
 *    re-emita um link novo via /my/ticket e consiga baixar.
 */
class DownloadAssetController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected TicketLinkSigner $signer,
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $params  = $request->getQueryParams();
        $token   = (string) ($params['token']   ?? '');
        $expires = (int)    ($params['expires'] ?? 0);
        $sig     = (string) ($params['sig']     ?? '');

        // Formato + TTL + assinatura HMAC. Qualquer um que falhar = 404
        // (não vaza informação sobre se o token existe ou expirou).
        if (! preg_match('/^[a-f0-9]{32,128}$/', $token) || $expires <= 0 || $sig === '') {
            throw new RouteNotFoundException();
        }

        // Single-shot por assinatura: a cache key é a SIG (não o token),
        // assim o dono pode gerar URLs novas pelo /my/ticket sem cada
        // request derrubar a anterior.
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

        // Verify com asset_id binding — sem isso, secret vazado mintaria
        // URL pra qualquer asset cujo token o atacante conhecesse.
        // Verify aceita fallback legacy (sem asset_id) — necessário pro
        // grace de URLs antigas em circulação dentro da TTL.
        if (! $this->signer->verify($token, $expires, $sig, (int) $asset->id)) {
            return new JsonResponse([
                'error'   => 'link_expired',
                'message' => 'Esse link expirou ou é inválido. Volte ao seu ingresso pra gerar um novo.',
            ], 410);
        }

        // Defense-in-depth: refund/cancel/revoke do order_item invalidam o
        // magic-link mesmo que a TTL ainda esteja viva e o atacante tenha
        // o QR. Carrega o item separadamente (não via relation eager) pra
        // pegar `order` e `license_revoked_at`.
        $orderItem = OrderItem::with('order')->find($asset->claimed_by_order_item_id);
        if (! $orderItem || ! $orderItem->order) {
            // Asset claimed por order_item órfão → revogar acesso.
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

        $storageDir = $this->paths->storage . '/marketplace/digital-assets';
        $filePath = $storageDir . '/' . basename($asset->path);
        if (! is_file($filePath)) {
            return new JsonResponse(['error' => 'file_missing'], 500);
        }

        // Audit log — quem baixou e quando. Posse do link basta, mas o
        // log existe pra detectar uso anômalo (ex: 100 downloads do
        // mesmo IP em 1 minuto = QR vazou).
        DownloadLog::create([
            'order_item_id' => $asset->claimed_by_order_item_id,
            'user_id'       => null, // magic-link, sem sessão
            'ip'            => ClientIp::resolve($request),
            'downloaded_at' => Carbon::now(),
        ]);

        $filename = $asset->filename ?: 'ticket.bin';
        // mime_type é gravado pelo UploadAssetController (cliente-controlled
        // ou finfo). Validamos contra allowlist segura aqui — senão
        // `text/html` forjado vira XSS armazenado no Content-Type da response
        // via magic-link. Default = octet-stream que força download genérico.
        $mime = self::sanitizeMime($asset->mime_type);

        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'ticket';
        // inline pra PDFs/imagens (abrem direto no browser/scanner) —
        // attachment força download. Inline funciona melhor pra QR scan
        // (cai no PDF e o usuário vê na hora). Filename* também usa o
        // valor sanitizado pra evitar refletir CR/LF originais em logs.
        $disp = 'inline; filename="' . $safe . '"; filename*=UTF-8\'\'' . rawurlencode($safe);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new JsonResponse(['error' => 'file_unreadable'], 500);

        // Marca a sig como usada — TTL = tempo restante até o expires.
        // Min 60s pra cobrir clientes lentos / retries do mesmo URL na
        // mesma sessão de download (curl com retry, browser refresh).
        $ttl = max(60, $expires - time());
        $this->cache->put($usedKey, 1, $ttl);

        // Headers defensivos: bloqueia MIME-sniffing (PDF/SVG com payload
        // executável), iframes externos, indexação. PDFs podem embutir JS,
        // então isolamos via CSP sandbox.
        $headers = [
            'Content-Type'           => $mime,
            'Content-Length'         => (string) filesize($filePath),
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

    /**
     * Allowlist de MIMEs que podem aparecer no Content-Type da response.
     * Tudo fora da lista cai pra octet-stream (download genérico, browser
     * não interpreta). Bloqueia text/html, application/javascript,
     * image/svg+xml e MIMEs spoofados via upload de admin.
     */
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
