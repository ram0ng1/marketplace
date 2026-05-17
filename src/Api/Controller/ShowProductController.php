<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\Product\ProductOwnershipFlags;
use Ramon\Marketplace\Service\Product\ProductVisibilityResolver;
use Ramon\Marketplace\Service\ProductOwnership;

class ShowProductController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected ProductVisibilityResolver $visibility,
        protected ProductOwnershipFlags $flags,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $product = $this->locate($request->getQueryParams());
        if (! $product || ! $this->visibility->isTypeEnabled($product)) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);
        if (! $this->ownership->canView($actor, $product)) {
            throw new RouteNotFoundException();
        }

        $product->increment('views');

        return new JsonResponse(['data' => $this->serialize($product, $this->flags->compute($actor, $product))]);
    }

    protected function locate(array $q): ?Product
    {
        $id     = (int) ($q['id']     ?? 0);
        $vendor = trim((string) ($q['vendor'] ?? ''));
        $name   = trim((string) ($q['name']   ?? ''));
        $slug   = trim((string) ($q['slug']   ?? ''));

        $query = Product::with(['category', 'reviews.user', 'digital'])
            ->where('active', true);

        if ($vendor !== '' && $name !== '') {
            return $query->where('package_name', $vendor . '/' . $name)->first();
        }
        if ($slug !== '') {
            return $query->where('slug', $slug)->first();
        }
        return $query->find($id);
    }

    /**
     * @param array<string,mixed> $flags
     * @return array<string,mixed>
     */
    protected function serialize(Product $product, array $flags): array
    {
        return [
            'id'            => $product->id,
            'name'          => $product->name,
            'slug'          => $product->slug,
            'package_name'  => $product->package_name,
            'price'         => (float) $product->price,
            'shipping_cost' => (float) $product->shipping_cost,
            'stock'         => $product->stock,
            'type'          => $product->type,
            'image'         => $product->image,
            'screenshots'   => is_array($product->screenshots) ? $product->screenshots : [],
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
            'price_yearly'   => $product->hasDualBilling() ? (float) $product->price_yearly : null,
            'has_dual_billing' => $product->hasDualBilling(),
            'visibility'     => $product->visibility,
            'unique_per_buyer' => (bool) $product->unique_per_buyer,
            'pool_available'   => $product->isUniquePerBuyer() ? $product->availableAssetsCount() : null,
            'has_download'   => (bool) $product->digital,
            'download_limit' => $product->digital?->download_limit ?? 0,
            'version'        => $product->digital?->version,
            'changelog'      => $product->digital?->changelog,
            'version_updated_at' => $product->digital?->version_updated_at?->toIso8601String(),
            'already_subscribed'       => $flags['already_subscribed'],
            'subscription_cancelling'  => $flags['subscription_cancelling'],
            'subscription_period_end'  => $flags['subscription_period_end'],
            'already_owned'            => $flags['already_owned'],
            'existing_order_id'        => $flags['existing_order_id'],
            'existing_subscription_id' => $flags['existing_subscription_id'],
        ];
    }
}
