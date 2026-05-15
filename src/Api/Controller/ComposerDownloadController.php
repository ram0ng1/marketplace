<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Paths;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Service\LicenseObfuscator;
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
    public function __construct(
        protected Paths $paths,
        protected LoggerInterface $logger,
        protected LicenseObfuscator $obfuscator,
        protected \Ramon\Marketplace\Service\ZipPostProcessor $zipProcessor,
    ) {}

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
        if (! $item) {
            $this->logger->warning('[marketplace] composer download: orderItem not found', [
                'order_item_id' => $id,
                'token_user_id' => $token->user_id,
            ]);
            return new TextResponse('OrderItem #'.$id.' not found', 404);
        }

        if ($item->order?->user_id !== $token->user_id) {
            $this->logger->warning('[marketplace] composer download: ownership mismatch', [
                'order_item_id'    => $id,
                'order_user_id'    => $item->order?->user_id,
                'token_user_id'    => $token->user_id,
            ]);
            return new TextResponse('Forbidden', 403);
        }
        if ($item->order->payment_status !== 'paid') {
            $this->logger->info('[marketplace] composer download: order not paid', [
                'order_item_id'  => $id,
                'payment_status' => $item->order->payment_status,
            ]);
            return new TextResponse('Payment required', 402);
        }
        // Defesa em runtime: ordem cancelada/refundada perde acesso mesmo
        // que o cliente tenha a URL de download cacheada localmente.
        if (in_array($item->order->status, ['Cancelled', 'Refunded'], true)) {
            $this->logger->info('[marketplace] composer download: order cancelled/refunded', [
                'order_item_id' => $id,
                'order_status'  => $item->order->status,
            ]);
            return new TextResponse('Order cancelled', 410);
        }
        // Item revogado individualmente também perde acesso.
        if ($item->license_revoked_at) {
            $this->logger->info('[marketplace] composer download: item license revoked', [
                'order_item_id' => $id,
            ]);
            return new TextResponse('License revoked', 410);
        }
        if ($item->product_type !== 'digital' || ! $item->product?->digital || ! $item->product->package_name) {
            $this->logger->info('[marketplace] composer download: not a composer package', [
                'order_item_id' => $id,
                'product_type'  => $item->product_type,
                'has_digital'   => $item->product?->digital ? true : false,
                'package_name'  => $item->product?->package_name,
            ]);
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
                $this->logger->info('[marketplace] composer download: subscription inactive', [
                    'order_item_id' => $id,
                    'product_id'    => $item->product_id,
                    'user_id'       => $token->user_id,
                ]);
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
            $current = (string) ($item->product->digital->file_path ?? '');
            $filePath = $current !== '' ? $storageDir . '/' . basename($current) : null;
        }

        if (! $filePath || ! is_file($filePath)) {
            $this->logger->warning('[marketplace] composer download: file missing on disk', [
                'order_item_id'     => $id,
                'requested_version' => $requestedVersion,
                'expected_path'     => $filePath,
                'product_id'        => $item->product_id,
                'storage_dir'       => $storageDir,
            ]);
            return new TextResponse('File missing on server', 500);
        }

        // ── Per-customer license injection + obfuscação ─────────────
        // Resolve a license_key específica deste cliente (vem da
        // Subscription ativa OU do OrderItem one-time) e gera um ZIP
        // personalizado: edita .marketplace/license.php substituindo
        // {{LICENSE_KEY}} pela chave real, depois ofusca via base64-eval.
        // Cache por (orderItem, license_key hash) — invalidado quando
        // a chave muda (revoga + regenera).
        $licenseKey = $this->resolveLicenseKey($item);
        if ($licenseKey) {
            // cacheKey passa pelo obfuscator e potencialmente por logs.
            // Hasheia a license_key antes de chegar lá pra que um eventual
            // logger->debug('build', ['cacheKey' => ...]) NÃO vaze a chave
            // em plaintext (F-017). Hash determinístico mantém a chave
            // de cache estável; flush por mudança de chave continua funcionando.
            $personalized = $this->obfuscator->buildObfuscatedZip(
                $filePath,
                $licenseKey,
                cacheKey: $item->id . '|' . hash('sha256', $licenseKey),
                cacheBucket: 'personalized',
            );
            if ($personalized && is_file($personalized)) {
                $filePath = $personalized;

                // Camada 5/6: watermark per-cliente. Embute @ext-fp em
                // arquivos PHP aleatórios — se o ZIP vazar, admin grepa
                // o fingerprint e identifica de onde veio.
                // Aplica numa cópia (cache personalizado) — não toca o
                // ZIP-fonte global.
                try {
                    $this->zipProcessor->applyWatermark(
                        $personalized,
                        $licenseKey,
                        $token->user_id
                    );
                } catch (\Throwable $e) {
                    $this->logger->warning('[marketplace] watermark failed: '.$e->getMessage(), [
                        'order_item_id' => $item->id,
                    ]);
                }
            }
        }

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new TextResponse('File unreadable', 500);
        $stream = new Stream($fh);
        $filename = basename($item->product->digital->original_filename ?: $filePath);
        $safe = preg_replace('/[\r\n"]+/', '', $filename) ?: 'package.zip';

        return new Response($stream, 200, [
            'Content-Type'        => 'application/zip',
            'Content-Length'      => (string) filesize($filePath),
            'Content-Disposition' => 'attachment; filename="' . $safe . '"',
            'Cache-Control'       => 'private, no-store',
        ]);
    }

    /**
     * Resolve a license_key correta pra este download. Para produtos de
     * assinatura, vem da Subscription ativa do usuário. Para one-time,
     * vem do próprio OrderItem.
     */
    protected function resolveLicenseKey(OrderItem $item): ?string
    {
        if ($item->product?->isSubscription()) {
            $sub = Subscription::where('user_id', $item->order->user_id)
                ->where('product_id', $item->product_id)
                ->whereIn('status', [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES])
                ->whereNull('license_revoked_at')
                ->first();
            return $sub?->license_key;
        }
        return $item->license_key;
    }

    // Lógica de obfuscação extraída para o LicenseObfuscator service —
    // reaproveitada pelo DownloadVersionController do admin pra preview.
}
