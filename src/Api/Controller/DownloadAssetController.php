<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\DownloadLog;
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
 */
class DownloadAssetController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected TicketLinkSigner $signer,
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
        if (! $this->signer->verify($token, $expires, $sig)) {
            // Expirado ou sig inválida — link velho ou forjado.
            return new JsonResponse([
                'error'   => 'link_expired',
                'message' => 'Esse link expirou ou é inválido. Volte ao seu ingresso pra gerar um novo.',
            ], 410);
        }

        $asset = DigitalAsset::where('download_token', $token)
            ->whereNotNull('claimed_by_order_item_id')
            ->first();
        if (! $asset) throw new RouteNotFoundException();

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
            'ip'            => $request->getServerParams()['REMOTE_ADDR'] ?? null,
            'downloaded_at' => Carbon::now(),
        ]);

        $filename = $asset->filename ?: 'ticket.bin';
        $mime = $asset->mime_type ?: 'application/octet-stream';

        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'ticket';
        // inline pra PDFs/imagens (abrem direto no browser/scanner) —
        // attachment força download. Inline funciona melhor pra QR scan
        // (cai no PDF e o usuário vê na hora).
        $disp = 'inline; filename="' . $safe . '"; filename*=UTF-8\'\'' . rawurlencode($filename);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new JsonResponse(['error' => 'file_unreadable'], 500);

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
}
