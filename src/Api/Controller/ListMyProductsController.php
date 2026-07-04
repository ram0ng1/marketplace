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
use Ramon\Marketplace\Service\Product\BumpService;

/**
 * Lista os produtos do PRÓPRIO vendedor (área "Meus produtos"). Inclui o estado
 * do arquivo digital para o vendedor saber o que falta enviar, e o estado do
 * bump (quando pode subir de novo) por produto.
 */
class ListMyProductsController implements RequestHandlerInterface
{
    public function __construct(
        protected BumpService $bump,
    ) {}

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

        /** @var \Illuminate\Support\Collection<int, Product> $products */
        $products = Product::query()
            ->with('linkedBook')
            ->where('seller_id', (int) $seller->id)
            ->orderByDesc('id')
            ->get();

        /** @var \Illuminate\Database\Eloquent\Collection<int, DigitalProduct> $digitals */
        $digitals = DigitalProduct::query()
            ->whereIn('product_id', $products->pluck('id')->all())
            ->get();
        $byProduct = $digitals->keyBy('product_id');

        $data = array_map(function (Product $p) use ($byProduct, $actor) {
            $digital = $byProduct->get($p->id);
            $book = $p->linkedBook;
            $nextBump = $this->bump->nextAllowedAt($p, $actor);
            return [
                'id'                => (int) $p->id,
                'name'              => $p->name,
                'slug'              => $p->slug,
                'type'              => $p->type,
                'discussion_id'     => $p->discussion_id !== null ? (int) $p->discussion_id : null,
                'bumped_at'         => $p->bumped_at?->toIso8601String(),
                'next_bump_at'      => $nextBump?->toIso8601String(),
                'can_bump'          => $this->bump->enabled() && $nextBump === null,
                'book_id'           => $p->book_id !== null ? (int) $p->book_id : null,
                'book'              => $book !== null ? [
                    'authors'  => $book->authors,
                    'format'   => $book->format,
                    'language' => $book->language,
                ] : null,
                'category_id'       => (int) $p->category_id,
                'price'             => (float) $p->price,
                'shipping_cost'     => (float) $p->shipping_cost,
                'stock'             => (int) $p->stock,
                'description'       => $p->description,
                'image'             => $p->image,
                'package_name'      => $p->getAttribute('package_name'),
                'github_repo'       => $p->getAttribute('github_repo'),
                'screenshots'       => is_array($p->getAttribute('screenshots')) ? array_values($p->getAttribute('screenshots')) : [],
                'active'            => (bool) $p->active,
                'has_file'          => $digital !== null && ! empty($digital->file_path),
                'original_filename' => $digital?->original_filename,
                'file_size'         => $digital !== null ? (int) $digital->file_size : null,
            ];
        }, $products->all());

        return new JsonResponse([
            'data' => $data,
            'meta' => [
                'has_store'              => true,
                'store_active'           => $seller->isActive(),
                'bump_enabled'           => $this->bump->enabled(),
                'bump_cooldown_hours'    => $this->bump->cooldownHours($actor),
                'bump_is_premium'        => $this->bump->isPremium($actor),
            ],
        ]);
    }
}
