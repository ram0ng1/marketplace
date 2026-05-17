<?php

namespace Ramon\Marketplace\Service\Product;

use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\Product;

/**
 * Constrói o `Builder` de listagem pública de produtos: aplica os toggles
 * de tipo do marketplace, escopo de visibilidade pública para não-admins,
 * filtros vindos da query string e a ordenação por sort whitelistado.
 */
class ProductListingQueryBuilder
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
    ) {}

    /**
     * @param array<string,mixed> $params Query string normalizada.
     */
    public function build(?User $actor, array $params): Builder
    {
        $query = Product::with('category')
            ->withCount(['reviews as reviews_count' => fn ($r) => $r->where('approved', true)])
            ->withAvg(['reviews as rating_avg' => fn ($r) => $r->where('approved', true)], 'rating')
            ->withCount(['digitalAssets as pool_available' => fn ($d) => $d->whereNull('claimed_by_order_item_id')])
            ->where('active', true);

        if (! ($actor && ! $actor->isGuest() && $actor->isAdmin())) {
            $query->where('visibility', Product::VISIBILITY_PUBLIC);
        }

        $this->applyTypeToggles($query);
        $this->applyFilters($query, $params);
        $this->applySort($query, (string) ($params['sort'] ?? 'newest'));

        return $query;
    }

    protected function applyTypeToggles(Builder $query): void
    {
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
    }

    /**
     * @param array<string,mixed> $params
     */
    protected function applyFilters(Builder $query, array $params): void
    {
        if (!empty($params['search'])) {
            $needle = (string) $params['search'];
            $like   = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $needle) . '%';
            $query->where('name', 'like', $like);
        }
        if (!empty($params['category'])) {
            $cat = $params['category'];
            $categoryId = is_numeric($cat) ? (int) $cat : 0;
            if ($categoryId > 0) {
                $query->where('category_id', $categoryId);
            } else {
                $query->whereRaw('1 = 0');
            }
        }
        if (!empty($params['type']) && in_array($params['type'], ['physical', 'digital', 'service'], true)) {
            $query->where('type', $params['type']);
        }
        if (isset($params['pool'])) {
            if ((string) $params['pool'] === '1') {
                $query->where('unique_per_buyer', true);
            } elseif ((string) $params['pool'] === '0') {
                $query->where(fn($q2) => $q2->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false));
            }
        }
    }

    protected function applySort(Builder $query, string $sort): void
    {
        match ($sort) {
            'price_asc'  => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'name'       => $query->orderBy('name', 'asc'),
            default      => $query->orderBy('created_at', 'desc'),
        };
    }
}
