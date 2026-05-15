<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Foundation\Paths;
use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

/**
 * DELETE /marketplace/admin/products/{id}/file
 *
 * Remove o arquivo digital atual (DigitalProduct) de um produto. Também
 * apaga o arquivo físico no storage. Por segurança, o histórico de versões
 * (DigitalVersion) é preservado para não quebrar download de clientes que
 * ainda estejam em versões antigas — passe `?all=1` para apagar o histórico
 * também.
 */
class DeleteDigitalFileController extends AbstractAdminController
{
    public function __construct(protected Paths $paths) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $all = ($request->getQueryParams()['all'] ?? '0') === '1';

        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();

        $storageDir = $this->paths->storage . '/marketplace/digital';
        $base = realpath($storageDir);

        if ($product->digital) {
            // §13.4: basename() não basta — null byte e symlink escape exigem
            // realpath + prefix check antes do unlink. Helper safeUnlinkInside().
            self::safeUnlinkInside($base, $product->digital->file_path);
            $product->digital->delete();
        }

        if ($all) {
            // Apaga também todas as versões históricas e seus arquivos
            $versions = DigitalVersion::where('product_id', $product->id)->get();
            foreach ($versions as $v) {
                self::safeUnlinkInside($base, $v->file_path);
                $v->delete();
            }
        }

        return new EmptyResponse(204);
    }

    /**
     * Unlink defensivo §13.4: rejeita null byte / stream wrapper, aplica
     * basename pra remover dir components, depois realpath + prefix check
     * com DIRECTORY_SEPARATOR final.
     */
    protected static function safeUnlinkInside(string|false $base, ?string $filename): void
    {
        if ($base === false || ! is_string($filename) || $filename === '') return;
        if (str_contains($filename, "\0") || str_contains($filename, '://')) return;
        $bn = basename($filename);
        if ($bn === '' || str_starts_with($bn, '.')) return;
        $target = realpath($base . DIRECTORY_SEPARATOR . $bn);
        if ($target === false) return;
        if (! str_starts_with($target . DIRECTORY_SEPARATOR, $base . DIRECTORY_SEPARATOR)) return;
        @unlink($target);
    }
}
