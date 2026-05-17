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
            self::safeUnlinkInside($base, $product->digital->file_path);
            $product->digital->delete();
        }

        if ($all) {
            $versions = DigitalVersion::where('product_id', $product->id)->get();
            foreach ($versions as $v) {
                self::safeUnlinkInside($base, $v->file_path);
                $v->delete();
            }
        }

        return new EmptyResponse(204);
    }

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
