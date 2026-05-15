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

        if ($product->digital) {
            $file = $storageDir . '/' . basename($product->digital->file_path);
            if (is_file($file)) @unlink($file);
            $product->digital->delete();
        }

        if ($all) {
            // Apaga também todas as versões históricas e seus arquivos
            $versions = DigitalVersion::where('product_id', $product->id)->get();
            foreach ($versions as $v) {
                $file = $storageDir . '/' . basename($v->file_path);
                if (is_file($file)) @unlink($file);
                $v->delete();
            }
        }

        return new EmptyResponse(204);
    }
}
