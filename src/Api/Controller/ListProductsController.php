<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Service\ProductOwnership;

class ListProductsController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected ProductOwnership $ownership,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $actor = RequestUtil::getActor($request);
        $query = Product::with('category')->where('active', true);

        if (! ($actor && ! $actor->isGuest() && $actor->isAdmin())) {
            $query->where('visibility', Product::VISIBILITY_PUBLIC);
        }

        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        $query->where(function ($w) use ($physicalEnabled, $digitalEnabled, $poolEnabled, $composerEnabled) {
            $w->where('type', 'service');
            if ($physicalEnabled) {
                $w->orWhere('type', 'physical');
            }
            if ($poolEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where('unique_per_buyer', true));
            }
            if ($composerEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where(fn($q3) => $q3->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false))
                    ->whereNotNull('package_name')
                    ->where('package_name', '!=', ''));
            }
            if ($digitalEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where(fn($q3) => $q3->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false))
                    ->where(fn($q3) => $q3->whereNull('package_name')->orWhere('package_name', '')));
            }
        });

        if (!empty($q['search'])) {
            $needle = (string) $q['search'];
            $like   = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $needle) . '%';
            $query->where('name', 'like', $like);
        }
        if (!empty($q['category'])) {
            $query->where('category_id', (int) $q['category']);
        }
        if (!empty($q['type']) && in_array($q['type'], ['physical', 'digital', 'service'], true)) {
            $query->where('type', $q['type']);
        }
        if (isset($q['pool'])) {
            if ((string) $q['pool'] === '1') {
                $query->where('unique_per_buyer', true);
            } elseif ((string) $q['pool'] === '0') {
                $query->where(fn($q2) => $q2->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false));
            }
        }

        $sort = $q['sort'] ?? 'newest';
        match ($sort) {
            'price_asc'  => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'name'       => $query->orderBy('name', 'asc'),
            default      => $query->orderBy('created_at', 'desc'),
        };

        $limit  = min(100, max(1, (int) ($q['limit']  ?? 24)));
        $offset = max(0, (int) ($q['offset'] ?? 0));
        $total  = (clone $query)->count();

        $products = $query->offset($offset)->limit($limit)->get();

        $ownedProductIds = [];
        if (! $actor->isGuest() && $products->isNotEmpty()) {
            $pageIds = $products->pluck('id')->all();
            $ownedProductIds = array_flip($this->ownership->ownedFromSet($actor, $pageIds));
            $physicalIds = $products->where('type', 'physical')->pluck('id')->all();
            foreach ($physicalIds as $pid) {
                unset($ownedProductIds[$pid]);
            }
        }

        $items = $products->map(fn(Product $p) => [
            'id'            => $p->id,
            'name'          => $p->name,
            'slug'          => $p->slug,
            'type'          => $p->type,
            'package_name'  => $p->package_name,
            'price'         => (float) $p->price,
            'shipping_cost' => (float) $p->shipping_cost,
            'stock'         => $p->stock,
            'type'          => $p->type,
            'image'         => $p->image,
            'description'   => $p->description,
            'category'      => $p->category ? [
                'id'   => $p->category->id,
                'name' => $p->category->name,
                'slug' => $p->category->slug,
                'type' => $p->category->type,
            ] : null,
            'rating'         => round($p->averageRating(), 2),
            'reviews_count'  => $p->reviews()->count(),
            'is_open_source' => (bool) $p->is_open_source,
            'billing_cycle'  => $p->billing_cycle ?? 'one_time',
            'price_yearly'   => $p->hasDualBilling() ? (float) $p->price_yearly : null,
            'already_owned'  => isset($ownedProductIds[$p->id]),
            'unique_per_buyer' => (bool) $p->unique_per_buyer,
            'pool_available'   => $p->isUniquePerBuyer() ? $p->availableAssetsCount() : null,
        ]);

        return new JsonResponse([
            'data'  => $items,
            'total' => $total,
            'limit' => $limit,
            'offset'=> $offset,
        ]);
    }
}
