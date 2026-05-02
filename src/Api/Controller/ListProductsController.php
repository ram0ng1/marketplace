<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

class ListProductsController implements RequestHandlerInterface
{
    public function __construct(protected SettingsRepositoryInterface $settings) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();
        $query = Product::with('category')->where('active', true);

        // Toggles de feature: 4 categorias mutuamente exclusivas dentro
        // de "digital":
        //   - physical:  type=physical
        //   - pool:      type=digital + unique_per_buyer=true
        //   - composer:  type=digital + package_name set + NOT pool
        //   - digital:   type=digital + sem package_name + NOT pool (arquivo ZIP)
        //   - service:   type=service (sempre visível, sem toggle)
        $physicalEnabled = (bool) $this->settings->get('marketplace.physical_enabled', '1');
        $digitalEnabled  = (bool) $this->settings->get('marketplace.digital_enabled',  '1');
        $poolEnabled     = (bool) $this->settings->get('marketplace.pool_enabled',     '1');
        $composerEnabled = (bool) $this->settings->get('marketplace.composer_enabled', '1');

        $query->where(function ($w) use ($physicalEnabled, $digitalEnabled, $poolEnabled, $composerEnabled) {
            // Sempre mostra serviços (não tem toggle dedicado por enquanto)
            $w->where('type', 'service');
            if ($physicalEnabled) {
                $w->orWhere('type', 'physical');
            }
            // Pool (digital + unique_per_buyer)
            if ($poolEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where('unique_per_buyer', true));
            }
            // Composer (digital + package_name + NOT pool)
            if ($composerEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where(fn($q3) => $q3->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false))
                    ->whereNotNull('package_name')
                    ->where('package_name', '!=', ''));
            }
            // Digital regular (digital + NO package_name + NOT pool)
            if ($digitalEnabled) {
                $w->orWhere(fn($q2) => $q2
                    ->where('type', 'digital')
                    ->where(fn($q3) => $q3->whereNull('unique_per_buyer')->orWhere('unique_per_buyer', false))
                    ->where(fn($q3) => $q3->whereNull('package_name')->orWhere('package_name', '')));
            }
        });

        if (!empty($q['search'])) {
            $query->where('name', 'like', '%' . $q['search'] . '%');
        }
        if (!empty($q['category'])) {
            $query->where('category_id', (int) $q['category']);
        }
        if (!empty($q['type']) && in_array($q['type'], ['physical', 'digital', 'service'], true)) {
            $query->where('type', $q['type']);
        }
        // Sub-filtro pool: ?pool=1 → só pool, ?pool=0 → só digital regular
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

        // Pré-carrega o set de product_ids que o usuário JÁ possui — evita
        // N+1 queries no map(). Duas queries totais (sub + one-time) cobrem
        // toda a página, independente de quantos produtos tem.
        $ownedProductIds = [];
        $actor = RequestUtil::getActor($request);
        if (! $actor->isGuest() && $products->isNotEmpty()) {
            $pageIds = $products->pluck('id')->all();

            $subIds = Subscription::query()
                ->where('user_id', $actor->id)
                ->whereIn('product_id', $pageIds)
                ->whereNull('license_revoked_at')
                ->whereIn('status', [
                    ...Subscription::ACTIVE_STATUSES,
                    ...Subscription::GRACE_STATUSES,
                ])
                ->pluck('product_id')
                ->all();

            // OrderItems do user pra produtos da página atual. Filtramos pelo
            // TYPE ATUAL do produto (via whereHas product) em vez de
            // product_type snapshot do order_item.
            // Físicos ficam de fora: re-compráveis, badge "já possui" não
            // faz sentido (estoque/unidades adicionais).
            // Pedidos Cancelled/Refunded também ficam de fora.
            $itemRows = OrderItem::query()
                ->whereIn('product_id', $pageIds)
                ->whereNull('license_revoked_at')
                ->whereHas('product', fn ($q) => $q->whereIn('type', ['digital', 'service']))
                ->whereHas('order', fn ($q) => $q
                    ->where('user_id', $actor->id)
                    ->where('payment_status', 'paid')
                    ->whereNotIn('status', ['Cancelled', 'Refunded']))
                ->get(['product_id', 'order_id']);

            // Exclui items cuja Subscription correspondente foi cancelada
            // via /admin → Subscriptions (esse caminho NÃO muda Order.status,
            // então o filtro acima sozinho não pegava). Usa par (order_id,
            // product_id) que é único por OrderItem→Subscription.
            $cancelledPairs = Subscription::query()
                ->where('user_id', $actor->id)
                ->whereIn('product_id', $pageIds)
                ->where('status', 'cancelled')
                ->get(['order_id', 'product_id'])
                ->mapWithKeys(fn ($s) => [$s->order_id . ':' . $s->product_id => true])
                ->all();

            $itemIds = $itemRows
                ->reject(fn ($r) => isset($cancelledPairs[$r->order_id . ':' . $r->product_id]))
                ->pluck('product_id')
                ->all();

            $ownedProductIds = array_flip(array_merge($subIds, $itemIds));
            // Defesa extra: nunca marcar produto físico como owned (mesmo que
            // por algum motivo um OrderItem físico tenha vazado pra cima).
            // Listing pode trazer produto físico cuja compra original era
            // physical mesmo, mas o ID é compartilhado — protege o front.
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
