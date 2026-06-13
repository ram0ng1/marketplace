<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\DigitalProduct;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;

/**
 * Lista os produtos do PRÓPRIO vendedor (área "Meus produtos"). Inclui o estado
 * do arquivo digital para o vendedor saber o que falta enviar.
 */
class ListMyProductsController implements RequestHandlerInterface
{
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new JsonResponse(['data' => [], 'meta' => ['has_store' => false, 'store_active' => false]]);
        }

        /** @var \Illuminate\Database\Eloquent\Collection<int, Product> $products */
        $products = Product::query()
            ->where('seller_id', (int) $seller->id)
            ->orderByDesc('id')
            ->get();

        /** @var \Illuminate\Database\Eloquent\Collection<int, DigitalProduct> $digitals */
        $digitals = DigitalProduct::query()
            ->whereIn('product_id', $products->pluck('id')->all())
            ->get();
        $byProduct = $digitals->keyBy('product_id');

        $data = $products->map(function (Product $p) use ($byProduct) {
            $digital = $byProduct->get($p->id);
            return [
                'id'                => (int) $p->id,
                'name'              => $p->name,
                'slug'              => $p->slug,
                'price'             => (float) $p->price,
                'description'       => $p->description,
                'image'             => $p->image,
                'active'            => (bool) $p->active,
                'has_file'          => $digital !== null && ! empty($digital->file_path),
                'original_filename' => $digital?->original_filename,
                'file_size'         => $digital !== null ? (int) $digital->file_size : null,
            ];
        })->values()->all();

        return new JsonResponse([
            'data' => $data,
            'meta' => ['has_store' => true, 'store_active' => $seller->isActive()],
        ]);
    }
}
