<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Foundation\Config;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;

class OembedController implements RequestHandlerInterface
{
    public function __construct(
        protected Config $config,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if (! (bool) $this->settings->get('marketplace.embed_enabled', '1')) {
            return new JsonResponse(['found' => false, 'reason' => 'disabled']);
        }

        $url = (string) ($request->getQueryParams()['url'] ?? '');
        if ($url === '' || strlen($url) > 2048) {
            return new JsonResponse(['found' => false, 'reason' => 'bad_url']);
        }

        $forumBase = rtrim((string) $this->config->url(), '/');
        $parsedForum = parse_url($forumBase);
        $parsedUrl   = @parse_url($url);
        if (! is_array($parsedUrl) || empty($parsedUrl['host'])
            || ! is_array($parsedForum) || empty($parsedForum['host'])
            || strtolower($parsedUrl['host']) !== strtolower($parsedForum['host'])) {
            return new JsonResponse(['found' => false, 'reason' => 'foreign_url']);
        }

        $path = $parsedUrl['path'] ?? '';
        $product = $this->resolveProduct($path);

        if (! $product) {
            return new JsonResponse(['found' => false, 'reason' => 'not_found']);
        }

        if (! $product->active) {
            return new JsonResponse(['found' => false, 'reason' => 'inactive']);
        }

        if ($product->isPrivate()) {
            return new JsonResponse(['found' => false, 'reason' => 'not_found']);
        }

        if (! $this->isProductPubliclyEnabled($product)) {
            return new JsonResponse(['found' => false, 'reason' => 'type_disabled']);
        }

        $descriptionFull = strip_tags((string) ($product->description ?? ''));
        $description = $descriptionFull;
        if (mb_strlen($description) > 180) {
            $description = mb_substr($description, 0, 180) . '…';
        }
        if (mb_strlen($descriptionFull) > 1200) {
            $descriptionFull = mb_substr($descriptionFull, 0, 1200) . '…';
        }

        $imageUrl = null;
        if ($product->image) {
            $imageUrl = $forumBase . '/assets/marketplace/' . $product->image;
        }

        $canonical = $forumBase;
        if ($product->package_name && str_contains($product->package_name, '/')) {
            [$v, $n] = explode('/', $product->package_name, 2);
            $canonical .= '/extension/' . $v . '/' . $n;
        } elseif ($product->slug) {
            $canonical .= '/item/' . $product->slug;
        } else {
            $canonical .= '/product/' . $product->id;
        }

        return new JsonResponse([
            'found'          => true,
            'id'             => $product->id,
            'name'           => $product->name,
            'description'    => $description,
            'description_full' => $descriptionFull,
            'image_url'      => $imageUrl,
            'price'          => (float) $product->price,
            'price_yearly'   => $product->price_yearly !== null ? (float) $product->price_yearly : null,
            'billing_cycle'  => $product->billing_cycle ?? 'one_time',
            'dual_billing'   => $product->hasDualBilling(),
            'type'           => $product->type,
            'is_pool'        => $product->type === 'digital' && (bool) $product->unique_per_buyer,
            'is_composer'    => $product->type === 'digital' && ! empty($product->package_name),
            'package_name'   => $product->package_name,
            'is_open_source' => (bool) $product->is_open_source,
            'category'       => $product->category?->name,
            'rating'         => round((float) ($product->average_rating ?? 0), 2),
            'reviews_count'  => (int) ($product->reviews_count ?? 0),
            'url'            => $canonical,
        ], 200, [
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    protected function isProductPubliclyEnabled(Product $product): bool
    {
        if ($product->type === 'service') return true;

        if ($product->type === 'course') {
            return (bool) $this->settings->get('marketplace.course_enabled', '1');
        }

        if ($product->type === 'physical') {
            return (bool) $this->settings->get('marketplace.physical_enabled', '1');
        }

        if ($product->type === 'digital') {
            $isPool     = (bool) $product->unique_per_buyer;
            $isComposer = ! $isPool && ! empty($product->package_name);

            if ($isPool) return (bool) $this->settings->get('marketplace.pool_enabled', '1');
            if ($isComposer) return (bool) $this->settings->get('marketplace.composer_enabled', '1');
            return (bool) $this->settings->get('marketplace.digital_enabled', '1');
        }

        return true;
    }

    /**
     * Tenta resolver o produto a partir do PATH da URL. Cobre os 3
     * formatos de roteamento do marketplace.
     */
    protected function resolveProduct(string $path): ?Product
    {
        $path = '/' . ltrim($path, '/');

        // Agrega rating/contagem na própria query (withCount/withAvg) em vez
        // de carregar toda a relação `reviews` e reconsultá-la depois.
        $base = fn () => Product::with('category')
            ->withCount(['reviews as reviews_count' => fn ($q) => $q->where('approved', true)])
            ->withAvg(['reviews as average_rating' => fn ($q) => $q->where('approved', true)], 'rating');

        if (preg_match('#^/extension/([a-z][a-z0-9_.-]*)/([a-z][a-z0-9_.-]*)/?$#i', $path, $m)) {
            $package = strtolower($m[1] . '/' . $m[2]);
            return $base()->where('package_name', $package)->first();
        }

        if (preg_match('#^/item/([a-z0-9-]+)/?$#i', $path, $m)) {
            return $base()->where('slug', $m[1])->first();
        }

        if (preg_match('#^/product/(\d+)/?$#', $path, $m)) {
            return $base()->find((int) $m[1]);
        }

        return null;
    }
}
