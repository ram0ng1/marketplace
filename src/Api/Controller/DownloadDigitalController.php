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
use Ramon\Marketplace\DigitalAsset;
use Ramon\Marketplace\DownloadLog;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\AssetClaimer;

class DownloadDigitalController implements RequestHandlerInterface
{
    public function __construct(
        protected Paths $paths,
        protected AssetClaimer $assets,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();

        $id = (int) ($request->getQueryParams()['orderItem'] ?? null);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) throw new RouteNotFoundException();

        // Comparação strict — casts já tipam user_id como int, mas
        // double-cast defensivo aqui pra documentar a invariante.
        if ((int) $item->order->user_id !== (int) $actor->id) {
            throw new PermissionDeniedException();
        }
        if ($item->order->payment_status !== 'paid') {
            return new JsonResponse(['error' => 'payment_required'], 402);
        }
        // Defense-in-depth: refund/cancel devolvem 410. Espelha o que o
        // ComposerDownloadController já fazia (template). Sem isso, order
        // marcado 'Refunded' mas payment_status ainda 'paid' permite download.
        if (in_array($item->order->status, ['Cancelled', 'Refunded'], true)) {
            return new JsonResponse(['error' => 'order_cancelled'], 410);
        }
        // License revogada (admin clicou em "Revogar" no item específico,
        // ou DecideRefundRequest marcou revoked_license=true).
        if ($item->license_revoked_at !== null) {
            return new JsonResponse(['error' => 'license_revoked'], 410);
        }
        if ($item->product_type !== 'digital') {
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
        // Modo unique_per_buyer: serve o asset reservado pra esse order_item.
        // Se ainda não tem asset claimed (race entre webhook e download, ou
        // pool reabastecido depois da compra), tenta reclaim agora.
        // Pool NÃO tem download_limit — checamos só pra produtos digitais
        // regulares (pool é "posse do link" estilo ingresso).
        $isUnique = (bool) $item->product?->isUniquePerBuyer();
        if (! $isUnique && ! $item->canDownload()) {
            return new JsonResponse(['error' => 'download_limit_reached'], 429);
        }
        $asset = null;
        $filePath = null;
        $filename = null;
        $mime = null;

        if ($isUnique) {
            // Asset reservado pelo OrderObserver na compra. Se ausente,
            // é exceção (não fazemos lazy-claim aqui — evita estoque fantasma).
            $asset = DigitalAsset::where('claimed_by_order_item_id', $item->id)->first();
            if (! $asset) {
                return new JsonResponse([
                    'error'   => 'asset_not_ready',
                    'message' => 'Ingresso ainda não foi reservado. Contate o vendedor.',
                ], 503);
            }
            $storageDir = $this->paths->storage . '/marketplace/digital-assets';
            $filePath = $storageDir . '/' . basename($asset->path);
            $filename = $asset->filename;
            $mime = $asset->mime_type ?: 'application/octet-stream';
        } else {
            if (! $item->product?->digital) {
                return new JsonResponse(['error' => 'not_a_digital_product'], 422);
            }
            $storageDir = $this->paths->storage . '/marketplace/digital';
            $filePath = $storageDir . '/' . basename($item->product->digital->file_path);
            $filename = $item->product->digital->original_filename ?: basename($filePath);
            $mime = $item->product->digital->mime_type ?: 'application/octet-stream';
        }

        if (! is_file($filePath)) {
            return new JsonResponse(['error' => 'file_missing'], 500);
        }

        // Sanitização do filename — remove CR/LF (header injection) e
        // aspas (quebram o atributo quoted). Caracteres não-ASCII são
        // preservados via filename* (RFC 6266) — também sanitizando o
        // valor cru antes do rawurlencode (defense-in-depth: rawurlencode
        // já codifica %0D%0A mas valor original ainda reflete em logs).
        $safeFilename = preg_replace('/[\r\n"]+/', '', $filename) ?: 'download';
        $disp = 'attachment; filename="' . $safeFilename . '"; filename*=UTF-8\'\'' . rawurlencode($safeFilename);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new JsonResponse(['error' => 'file_unreadable'], 500);

        // Increment SOMENTE após o arquivo abrir. Se aborto antes disso (HTTP
        // disconnect, abuse), não consome quota do cliente. Sibling network
        // attacker não exaure cota com aborts.
        $item->increment('download_count');
        DownloadLog::create([
            'order_item_id' => $item->id,
            'user_id'       => $actor->id,
            'ip'            => \Ramon\Marketplace\Service\ClientIp::resolve($request),
            'downloaded_at' => Carbon::now(),
        ]);

        // Headers defensivos: bloqueia MIME-sniffing (PDF/SVG com payload
        // executável), iframes externos, e — pra PDFs — neutraliza JS
        // embutido via CSP sandbox.
        $headers = [
            'Content-Type'           => $mime,
            'Content-Length'         => (string) filesize($filePath),
            'Content-Disposition'    => $disp,
            'Cache-Control'          => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options'        => 'SAMEORIGIN',
            // Download autenticado nunca deve aparecer em SERP — paridade
            // com o DownloadAssetController.
            'X-Robots-Tag'           => 'noindex, nofollow',
        ];
        if (strtolower($mime) === 'application/pdf') {
            $headers['Content-Security-Policy'] = 'sandbox';
        }
        return (new Response(new Stream($fh), 200, $headers));
    }
}
