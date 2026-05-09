<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response;
use Laminas\Diactoros\Response\JsonResponse;
use Laminas\Diactoros\Response\TextResponse;
use Laminas\Diactoros\Stream;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Log\LoggerInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\LicenseObfuscator;

/**
 * GET /marketplace/admin/products/{product}/versions/{version}/download
 *
 * Permite que o admin baixe o ZIP ORIGINAL de uma versão (do disco em
 * `storage/marketplace/digital/`), SEM injeção de license_key e SEM
 * obfuscação — esse fluxo é só pra inspeção/backup do admin.
 *
 * Proteções:
 *  - AbstractAdminController garante `actor.isAdmin()`.
 *  - basename() em todos os filepaths (anti path traversal).
 *  - Sanitização do filename no Content-Disposition (anti header injection).
 *  - Rate limit: 30 downloads / 5min por admin (cache).
 *  - Logger registra cada download (auditoria — quem baixou o quê e quando).
 *  - Cache-Control: private, no-store (não cacheia em proxies).
 */
class DownloadVersionController extends AbstractAdminController
{
    /** Limite de downloads por janela. */
    protected const MAX_DOWNLOADS = 30;
    /** Janela em segundos. */
    protected const WINDOW_SECONDS = 300;

    /** Chave demo usada na preview obfuscada — nunca é uma chave válida no marketplace. */
    protected const ADMIN_PREVIEW_KEY = 'ADMIN_PREVIEW_KEY_NOT_VALID';

    public function __construct(
        protected Paths $paths,
        protected CacheRepository $cache,
        protected LoggerInterface $logger,
        protected LicenseObfuscator $obfuscator,
    ) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);

        $productId = (int) ($request->getQueryParams()['product'] ?? 0);
        $version   = (string) ($request->getQueryParams()['version'] ?? '');
        // ?obfuscated=1 retorna o ZIP COM a license.php injetada e ofuscada
        // (mesmo processo do download de cliente, mas com chave demo). Útil
        // pra inspecionar o que o cliente realmente recebe — sem ter que
        // pegar acesso ao token Composer dele.
        $obfuscated = (string) ($request->getQueryParams()['obfuscated'] ?? '') === '1';

        if ($productId <= 0 || $version === '') {
            return new JsonResponse(['error' => 'invalid_params'], 422);
        }

        // Rate limit por admin — protege contra script tentando baixar TUDO
        // em uma rajada. Cache key fixa por actor; janela rolling.
        $bucket = sprintf('mp.admin.dlver.%d', $actor->id);
        $tries  = (int) $this->cache->get($bucket, 0);
        if ($tries >= self::MAX_DOWNLOADS) {
            $this->logger->warning('[marketplace] admin download rate-limited', [
                'actor_id' => $actor->id,
                'product'  => $productId,
                'version'  => $version,
                'tries'    => $tries,
            ]);
            return new JsonResponse(['error' => 'rate_limited'], 429);
        }
        $this->cache->put($bucket, $tries + 1, self::WINDOW_SECONDS);

        $product = Product::find($productId);
        if (! $product) throw new RouteNotFoundException();

        // Procura a versão específica no histórico. Se não encontrou, tenta
        // a versão "current" do DigitalProduct como fallback (compatível com
        // produtos antigos sem entradas em digital_versions).
        $row = DigitalVersion::where('product_id', $productId)
            ->where('version', $version)
            ->first();

        if (! $row) {
            $product->loadMissing('digital');
            if ($product->digital && $product->digital->version === $version) {
                $row = (object) [
                    'file_path'         => $product->digital->file_path,
                    'original_filename' => $product->digital->original_filename,
                    'file_size'         => $product->digital->file_size,
                    'mime_type'         => $product->digital->mime_type ?? 'application/zip',
                ];
            } else {
                throw new RouteNotFoundException();
            }
        }

        // basename() neutraliza qualquer "../" que possa ter entrado no DB
        // (defesa em profundidade — campo file_path é controlado pelo
        // upload controller, mas paranoia é boa nessa camada).
        $storageDir = $this->paths->storage . '/marketplace/digital';
        $filePath   = $storageDir . '/' . basename((string) $row->file_path);

        if (! is_file($filePath)) {
            $this->logger->warning('[marketplace] admin download: file missing on disk', [
                'product_id' => $productId,
                'version'    => $version,
                'expected'   => $filePath,
            ]);
            return new TextResponse('File missing on server', 500);
        }

        // Variant ofuscada: aplica o mesmo pipeline do ComposerDownload
        // (license.php injetado com `ADMIN_PREVIEW_KEY_NOT_VALID` + obfuscação)
        // e serve o ZIP processado em vez do original. Cache fica em
        // bucket SEPARADO (`admin-preview/`) — admin nunca vê cache de cliente.
        if ($obfuscated) {
            $previewZip = $this->obfuscator->buildObfuscatedZip(
                $filePath,
                self::ADMIN_PREVIEW_KEY,
                cacheKey: 'admin|' . $productId . '|' . $version,
                cacheBucket: 'admin-preview',
            );
            if (! $previewZip || ! is_file($previewZip)) {
                $this->logger->warning('[marketplace] admin obfuscated preview build failed', [
                    'product_id' => $productId,
                    'version'    => $version,
                ]);
                return new TextResponse('Could not build obfuscated preview', 500);
            }
            $filePath = $previewZip;
        }

        // Sanitiza o filename pra Content-Disposition — remove CR/LF/aspas
        // que poderiam quebrar o header (header injection).
        $original = (string) ($row->original_filename ?: basename($filePath));
        if ($obfuscated) {
            // Sufixo `-obfuscated` no nome pra admin distinguir o arquivo
            // baixado depois (ambos podem coexistir na pasta de Downloads).
            $original = preg_replace('/(\.zip)$/i', '-obfuscated$1', $original);
        }
        $safeName = preg_replace('/[\r\n"\\\\]+/', '', $original) ?: 'package.zip';

        $this->logger->info('[marketplace] admin downloaded version', [
            'actor_id'   => $actor->id,
            'product_id' => $productId,
            'version'    => $version,
            'variant'    => $obfuscated ? 'obfuscated' : 'original',
            'file'       => basename($filePath),
        ]);

        $fh = @fopen($filePath, 'rb');
        if (! $fh) return new TextResponse('File unreadable', 500);
        $stream = new Stream($fh);

        return new Response($stream, 200, [
            'Content-Type'        => $row->mime_type ?: 'application/zip',
            'Content-Length'      => (string) filesize($filePath),
            'Content-Disposition' => 'attachment; filename="' . $safeName . '"',
            'Cache-Control'       => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
