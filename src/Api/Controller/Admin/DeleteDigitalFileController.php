<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Illuminate\Contracts\Filesystem\Filesystem;
use Laminas\Diactoros\Response\EmptyResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\DigitalVersion;
use Ramon\Marketplace\Product;

class DeleteDigitalFileController extends AbstractAdminController
{
    protected const SUBDIR = 'digital';

    public function __construct(protected FilesystemFactory $filesystem) {}

    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $all = ($request->getQueryParams()['all'] ?? '0') === '1';

        $product = Product::with('digital')->find($id);
        if (! $product) throw new RouteNotFoundException();

        $disk = $this->filesystem->disk('marketplace-private');

        if ($product->digital) {
            self::safeDelete($disk, $product->digital->file_path);
            $product->digital->delete();
        }

        if ($all) {
            $versions = DigitalVersion::where('product_id', $product->id)->get();
            foreach ($versions as $v) {
                self::safeDelete($disk, $v->file_path);
                $v->delete();
            }
        }

        return new EmptyResponse(204);
    }

    /**
     * Apaga arquivo dentro do subdir `digital/` validando que o filename é
     * uma basename simples (sem traversal, sem null byte, sem scheme).
     * Flysystem-local já confina por prefixo, mas mantemos o filtro para
     * curto-circuitar antes da chamada.
     */
    protected static function safeDelete(Filesystem $disk, ?string $filename): void
    {
        if (! is_string($filename) || $filename === '') return;
        if (str_contains($filename, "\0") || str_contains($filename, '://')) return;
        $bn = basename($filename);
        if ($bn === '' || str_starts_with($bn, '.') || $bn !== $filename) return;
        $key = self::SUBDIR.'/'.$bn;
        if ($disk->exists($key)) {
            $disk->delete($key);
        }
    }
}
