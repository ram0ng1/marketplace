<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;

class ShowProductController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) (($request->getQueryParams()['id'] ?? null) ?? 0);
        $product = Product::with(['category', 'reviews.user', 'digital'])
            ->where('active', true)
            ->find($id);

        if (! $product) {
            throw new RouteNotFoundException();
        }

        // Físicos escondidos da loja pública quando a feature está off
        if ($product->type === 'physical'
            && ! (bool) $this->settings->get('marketplace.physical_enabled', '1')) {
            throw new RouteNotFoundException();
        }

        $product->increment('views');

        return new JsonResponse(['data' => [
            'id'            => $product->id,
            'name'          => $product->name,
            'slug'          => $product->slug,
            'price'         => (float) $product->price,
            'shipping_cost' => (float) $product->shipping_cost,
            'stock'         => $product->stock,
            'type'          => $product->type,
            'image'         => $product->image,
            'description'   => $product->description,
            'features'      => $product->features,
            'category'      => $product->category ? [
                'id'   => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
                'type' => $product->category->type,
            ] : null,
            'rating'         => round($product->averageRating(), 2),
            'reviews_count'  => $product->reviews()->where('approved', true)->count(),
            'is_open_source' => (bool) $product->is_open_source,
            'billing_cycle'  => $product->billing_cycle ?? 'one_time',
            'has_download'   => (bool) $product->digital,
            'download_limit' => $product->digital?->download_limit ?? 0,
            'version'        => $product->digital?->version,
            'changelog'      => $product->digital?->changelog,
            'version_updated_at' => $product->digital?->version_updated_at?->toIso8601String(),
        ]]);
    }
}
