<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Subscription;

/**
 * GET /api/marketplace/composer/download/{orderItem}.zip
 * Serve o ZIP do pacote para o Composer. HTTP Basic auth.
 * Diferente do DownloadDigitalController (usado pela interface humana),
 * este endpoint NÃO incrementa download_count nem aplica download_limit —
 * o Composer baixa várias vezes e não faria sentido contar.
 */
class ComposerDownloadController implements RequestHandlerInterface
{
    public function __construct(protected Paths $paths) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $token = ComposerAuth::resolveToken($request);
        if (! $token) {
            return new TextResponse('Unauthorized', 401, [
                'WWW-Authenticate' => 'Basic realm="Marketplace Composer"',
            ]);
        }

        $id = (int) ($request->getQueryParams()['orderItem'] ?? 0);
        $item = OrderItem::with('order', 'product.digital')->find($id);
        if (! $item) return new TextResponse('Not found', 404);

        if ($item->order?->user_id !== $token->user_id) {
            return new TextResponse('Forbidden', 403);
        }
        if ($item->order->payment_status !== 'paid') {
            return new TextResponse('Payment required', 402);
        }
        if ($item->product_type !== 'digital' || ! $item->product?->digital || ! $item->product->package_name) {
            return new TextResponse('Not a package', 422);
        }

        // Se o produto é assinatura, verifica se o usuário tem uma sub ativa.
        // Isso garante que clientes com sub cancelada percam acesso mesmo se
        // tiverem a URL de download cacheada.
        if ($item->product->isSubscription()) {
            $active = Subscription::where('user_id', $token->user_id)
                ->where('product_id', $item->product_id)
                ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
                ->exists();
            if (! $active) {
                return new TextResponse('Subscription inactive', 402);
            }
        }

        $storageDir = $this->paths->storage . '/marketplace/digital';

        // Se houver ?v=X.Y.Z, tenta servir essa versão específica do histórico
        $requestedVersion = (string) ($request->getQueryParams()['v'] ?? '');
        $filePath = null;
        if ($requestedVersion !== '') {
            $v = DigitalVersion::where('product_id', $item->product_id)
                ->where('version', $requestedVersion)
                ->first();
            if ($v) {
                $filePath = $storageDir . '/' . basename($v->file_path);
            }
        }
        // Fallback: versão corrente do DigitalProduct
        if (! $filePath || ! is_file($filePath)) {
            $filePath = $storageDir . '/' . basename($item->product->digital->file_path);
        }

        if (! is_file($filePath)) {
            return new TextResponse('File missing', 500);
        }

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new TextResponse('File unreadable', 500);
        $stream = new Stream($fh);
        $filename = basename($item->product->digital->original_filename ?: $filePath);
        // Sanitização anti header-injection.
        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'package.zip';

        return new Response($stream, 200, [
            'Content-Type'        => 'application/zip',
            'Content-Length'      => (string) filesize($filePath),
            'Content-Disposition' => 'attachment; filename="' . $safe . '"',
            'Cache-Control'       => 'private, no-store',
        ]);
    }
}
