<?php

namespace Ramon\Marketplace\Service\Product;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;
use Ramon\Marketplace\OrderItem;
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
     *
     * @return Builder<Product>
     */
    public function build(?User $actor, array $params): Builder
    {
        $query = Product::with('category', 'seller.user', 'linkedBook', 'tags')
            ->withCount(['reviews as reviews_count' => fn ($r) => $r->where('approved', true)])
            ->withAvg(['reviews as rating_avg' => fn ($r) => $r->where('approved', true)], 'rating')
            ->withCount(['digitalAssets as pool_available' => fn ($d) => $d->whereNull('claimed_by_order_item_id')])
            ->where('active', true)
            // Planos (tiers) vivem só na página /plans — nunca na loja geral.
            ->where(fn ($q) => $q->whereNull('is_plan')->orWhere('is_plan', false));

        // Multivendedor: produto de vendedor só aparece se a loja está aprovada
        // (active). Produto do admin (seller_id NULL) sempre aparece. Quando o
        // marketplace multivendedor está desligado, produtos de vendedor somem
        // por completo da loja — só o catálogo do admin é exibido.
        if ((bool) $this->settings->get('marketplace.sellers_enabled', '0')) {
            $activeSellerIds = \Ramon\Marketplace\Seller::query()->where('status', 'active')->select('id');
            $query->where(function ($w) use ($activeSellerIds) {
                $w->whereNull('seller_id')->orWhereIn('seller_id', $activeSellerIds);
            });
        } else {
            $query->whereNull('seller_id');
        }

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
        // Filtro "Livros": só produtos realmente cadastrados como livro (book_id).
        // Produtos de vendedor NÃO são necessariamente livros — aparecem na loja
        // normalmente, e só entram aqui se tiverem um livro vinculado.
        if (isset($params['book']) && (string) $params['book'] === '1') {
            $query->whereNotNull('book_id');
        }
        if (isset($params['pool'])) {
            if ((string) $params['pool'] === '1') {
                $query->where('unique_per_buyer', true);
            } elseif ((string) $params['pool'] === '0') {
                $query->where(fn($q2) => $q2->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false));
            }
        }
        // Destaque (staff picks): curadoria do admin.
        if (isset($params['featured']) && (string) $params['featured'] === '1') {
            $query->where('featured', true);
        }
        // Filtro facetado por tag (slug). whereHas mantém o Builder Eloquent.
        if (!empty($params['tag'])) {
            $slug = (string) $params['tag'];
            $query->whereHas('tags', fn ($t) => $t->where('marketplace_tags.slug', $slug));
        }
    }

    protected function applySort(Builder $query, string $sort): void
    {
        // "Em alta": ordena pelo número de vendas pagas nos últimos 30 dias
        // (subquery correlacionada por produto). Empate cai no mais recente.
        if ($sort === 'trending') {
            $cutoff = Carbon::now()->subDays(30)->toDateTimeString();
            $query
                ->orderByDesc(
                    OrderItem::query()
                        ->selectRaw('count(*)')
                        ->join('marketplace_orders as mo', 'mo.id', '=', 'marketplace_order_items.order_id')
                        ->whereColumn('marketplace_order_items.product_id', 'marketplace_products.id')
                        ->where('mo.payment_status', 'paid')
                        ->where('marketplace_order_items.created_at', '>=', $cutoff)
                )
                ->orderBy('created_at', 'desc');

            return;
        }

        // Padrão "recentes": ordena por bumped_at (subir o anúncio o traz ao topo);
        // todo produto nasce com bumped_at = created_at, então sem bumps equivale
        // à ordem cronológica. Desempate por id.
        match ($sort) {
            'price_asc'  => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'name'       => $query->orderBy('name', 'asc'),
            default      => $query->orderBy('bumped_at', 'desc')->orderBy('id', 'desc'),
        };
    }
}
