<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

/**
 * DELETE /marketplace/admin/products/{product}/versions/{version}
 *
 * Remove uma versão específica do histórico. Se for a versão "current" do
 * produto, promove a próxima mais recente (ou desassocia o DigitalProduct).
 * Arquivo físico no disco também é apagado, a menos que outra versão esteja
 * apontando para o mesmo file_path.
 */
class DeleteVersionController extends AbstractAdminController
{
    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $productId = (int) ($request->getQueryParams()['product'] ?? 0);
        $versionNum = (string) ($request->getQueryParams()['version'] ?? '');

        $product = Product::with('digital')->find($productId);
        if (! $product) throw new RouteNotFoundException();

        $version = DigitalVersion::where('product_id', $productId)
            ->where('version', $versionNum)
            ->first();
        if (! $version) throw new RouteNotFoundException();

        $deletedFilePath = $version->file_path;
        $wasCurrent = $product->digital?->version === $version->version;

        $version->delete();

        // Apaga arquivo físico SE nenhuma outra versão apontar pra ele.
        // §13.4: realpath + prefix check antes do unlink.
        $base = realpath($this->paths->storage . '/marketplace/digital');
        $stillUsed = DigitalVersion::where('product_id', $productId)
            ->where('file_path', $deletedFilePath)
            ->exists();
        if (! $stillUsed && $deletedFilePath
            && $base !== false
            && ! str_contains($deletedFilePath, "\0")
            && ! str_contains($deletedFilePath, '://')) {
            $target = realpath($base . DIRECTORY_SEPARATOR . basename($deletedFilePath));
            if ($target !== false
                && str_starts_with($target . DIRECTORY_SEPARATOR, $base . DIRECTORY_SEPARATOR)) {
                @unlink($target);
            }
        }

        // Se era a versão atual, promove a próxima mais recente
        if ($wasCurrent) {
            $next = DigitalVersion::where('product_id', $productId)
                ->orderByDesc('released_at')
                ->orderByDesc('id')
                ->first();

            $digital = DigitalProduct::firstOrNew(['product_id' => $productId]);
            if ($next) {
                $digital->version = $next->version;
                $digital->file_path = $next->file_path;
                $digital->original_filename = $next->original_filename;
                $digital->file_size = $next->file_size;
                $digital->mime_type = $next->mime_type;
                $digital->changelog = $next->changelog;
                $digital->save();
            } elseif ($digital->exists) {
                // Nenhuma outra versão — limpa a referência de arquivo
                $digital->version = null;
                $digital->file_path = null;
                $digital->original_filename = null;
                $digital->file_size = 0;
                $digital->save();
            }
        }

        return new JsonResponse(['data' => ['deleted' => true, 'promoted' => $wasCurrent]]);
    }
}
