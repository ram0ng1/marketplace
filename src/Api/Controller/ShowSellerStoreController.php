<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\Exception\RouteNotFoundException;
use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\SellerReview;
use Ramon\Marketplace\Service\SellerReviewService;
use Ramon\Marketplace\Support\SellerPresenter;

/**
 * Vitrine pública de uma loja (estande do vendedor): cabeçalho da loja + nota,
 * produtos ativos e as avaliações aprovadas. Só lojas `active` aparecem. Indica
 * se o ator pode avaliar (comprou e ainda não avaliou).
 */
class ShowSellerStoreController implements RequestHandlerInterface
{
    public function __construct(
        protected SettingsRepositoryInterface $settings,
        protected SellerReviewService $reviews,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if (! (bool) $this->settings->get('marketplace.sellers_enabled', false)) {
            throw new RouteNotFoundException();
        }

        $q = $request->getQueryParams();
        $userId = (int) ($q['id'] ?? 0);
        $base = Seller::query()->with('user')->where('status', Seller::STATUS_ACTIVE);
        $seller = $userId > 0
            ? $base->where('user_id', $userId)->first()
            : $base->where('store_slug', (string) ($q['slug'] ?? ''))->first();
        if ($seller === null) {
            throw new RouteNotFoundException();
        }

        $actor = RequestUtil::getActor($request);

        /** @var \Illuminate\Database\Eloquent\Collection<int, Product> $products */
        $products = Product::query()
            ->where('seller_id', (int) $seller->id)
            ->where('active', true)
            ->where('visibility', '!=', Product::VISIBILITY_PRIVATE)
            ->withAvg(['reviews as rating_avg' => fn ($r) => $r->where('approved', true)], 'rating')
            ->orderByDesc('id')
            ->limit(60)
            ->get();

        // Vendas pagas por produto (1 query agrupada) + total da loja. Join com
        // orders (em vez de whereHas) p/ contar só itens de pedidos pagos.
        $salesByProduct = OrderItem::query()
            ->join('marketplace_orders', 'marketplace_orders.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_orders.payment_status', 'paid')
            ->whereIn('marketplace_order_items.product_id', $products->pluck('id')->all())
            ->groupBy('marketplace_order_items.product_id')
            ->selectRaw('marketplace_order_items.product_id as pid, COUNT(*) as c')
            ->pluck('c', 'pid');
        $sellerSales = (int) OrderItem::query()
            ->join('marketplace_orders', 'marketplace_orders.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_orders.payment_status', 'paid')
            ->where('marketplace_order_items.seller_id', (int) $seller->id)
            ->count();

        /** @var \Illuminate\Database\Eloquent\Collection<int, SellerReview> $reviews */
        $reviews = SellerReview::query()
            ->with('product:id,name,slug', 'author')
            ->where('seller_id', (int) $seller->id)
            ->where('approved', true)
            ->orderByDesc('id')
            ->limit(30)
            ->get();

        $myReview = null;
        if (! $actor->isGuest()) {
            $myReview = SellerReview::query()
                ->where('seller_id', (int) $seller->id)
                ->where('author_id', (int) $actor->id)
                ->first();
        }

        $store = SellerPresenter::forOwner($seller);
        // store['verified'] (selo da LOJA) vem do presenter (coluna admin-controlled).
        unset($store['charges_enabled'], $store['payouts_enabled'], $store['connected'], $store['commission_rate']);
        $store['username']     = $seller->user?->username;
        $store['member_since'] = $seller->created_at?->year;
        $store['sales_count']  = $sellerSales;

        $canReview = $myReview === null
            && (int) $actor->id !== (int) $seller->user_id
            && $this->reviews->hasPurchased($actor, $seller);

        return new JsonResponse(['data' => [
            'store'      => $store,
            'products'   => $products->map(fn (Product $p) => [
                'id'      => (int) $p->id,
                'name'    => $p->name,
                'slug'    => $p->slug,
                'image'   => $p->image,
                'price'   => (float) $p->price,
                'type'    => $p->type,
                'sales'   => (int) ($salesByProduct[$p->id] ?? 0),
                'rating'  => $p->getAttribute('rating_avg') !== null ? round((float) $p->getAttribute('rating_avg'), 1) : null,
            ])->values()->all(),
            'reviews'    => $reviews->map(fn (SellerReview $r) => $this->presentReview($r))->values()->all(),
            'can_review' => $canReview,
            'my_review'  => $myReview !== null ? $this->presentReview($myReview) : null,
            'my_purchases' => $canReview ? $this->myPurchases($actor, $seller) : [],
        ]]);
    }

    /**
     * Produtos distintos que o ator comprou DESTE vendedor (itens de pedidos
     * pagos do próprio ator). Alimenta o seletor opcional do formulário de
     * avaliação. Vazio para visitante ou sem compras.
     *
     * @return array<int, array{id: int, name: string}>
     */
    protected function myPurchases(\Flarum\User\User $actor, Seller $seller): array
    {
        if ($actor->isGuest()) {
            return [];
        }

        $rows = OrderItem::query()
            ->join('marketplace_orders', 'marketplace_orders.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_orders.payment_status', 'paid')
            ->where('marketplace_orders.user_id', (int) $actor->id)
            ->where('marketplace_order_items.seller_id', (int) $seller->id)
            ->groupBy('marketplace_order_items.product_id', 'marketplace_order_items.product_name')
            ->orderByDesc('marketplace_order_items.product_id')
            ->limit(50)
            ->pluck('marketplace_order_items.product_name', 'marketplace_order_items.product_id');

        $out = [];
        foreach ($rows as $id => $name) {
            $out[] = ['id' => (int) $id, 'name' => (string) $name];
        }

        return $out;
    }

    /**
     * @return array<string, mixed>
     */
    protected function presentReview(SellerReview $r): array
    {
        return [
            'id'           => (int) $r->id,
            'rating'       => (int) $r->rating,
            'body'         => $r->body,
            'product_id'   => $r->product_id !== null ? (int) $r->product_id : null,
            'product_name' => $r->product?->name,
            'seller_reply' => $r->seller_reply,
            'author'       => $r->author ? [
                'username'     => $r->author->username,
                'display_name' => $r->author->display_name,
            ] : null,
            'created_at'   => $r->created_at?->toIso8601String(),
        ];
    }
}
