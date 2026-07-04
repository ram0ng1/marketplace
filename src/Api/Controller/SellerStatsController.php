<?php

namespace Ramon\Marketplace\Api\Controller;

use Carbon\Carbon;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\NotAuthenticatedException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\MarketplacePayout;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Seller;

/**
 * Analytics de vendas do PRÓPRIO vendedor: faturamento bruto, repasse líquido,
 * comissão, pedidos, top itens, receita diária (30d) e o resumo dos repasses —
 * tudo escopado ao seller_id do ator. Espelha o DashboardStatsController (admin
 * global), mas filtrado pela loja. Devolve data=null quando o ator não tem loja.
 */
class SellerStatsController implements RequestHandlerInterface
{
    protected const CACHE_TTL_SECONDS = 300;

    public function __construct(
        protected CacheRepository $cache,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) {
            throw new NotAuthenticatedException();
        }

        $seller = Seller::forUser($actor);
        if ($seller === null) {
            return new JsonResponse(['data' => null]);
        }

        $sellerId = (int) $seller->id;
        $bucket = (int) floor(time() / self::CACHE_TTL_SECONDS);
        $key = 'mp.seller.stats.' . $sellerId . '.' . $bucket;

        $payload = $this->cache->remember($key, self::CACHE_TTL_SECONDS, fn () => $this->build($sellerId));

        return new JsonResponse(['data' => $payload]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function build(int $sellerId): array
    {
        $base = fn () => OrderItem::query()
            ->join('marketplace_orders as o', 'o.id', '=', 'marketplace_order_items.order_id')
            ->where('marketplace_order_items.seller_id', $sellerId)
            ->where('o.payment_status', 'paid');

        // Agregado sem grupo → sempre uma linha (zeros quando não há vendas).
        $t = $base()->selectRaw(
            'COALESCE(SUM(marketplace_order_items.price * marketplace_order_items.quantity), 0) as gross,'
            . ' COALESCE(SUM(marketplace_order_items.seller_amount), 0) as net,'
            . ' COALESCE(SUM(marketplace_order_items.quantity), 0) as units,'
            . ' COUNT(DISTINCT marketplace_order_items.order_id) as orders,'
            . ' COUNT(DISTINCT o.user_id) as customers'
        )->first();

        $gross = round((float) ($t->gross ?? 0), 2);
        $net = round((float) ($t->net ?? 0), 2);

        $from = Carbon::now()->subDays(30)->startOfDay();
        $daily = $base()
            ->where('o.created_at', '>=', $from)
            ->selectRaw(
                'CAST(o.created_at AS DATE) as d,'
                . ' SUM(marketplace_order_items.price * marketplace_order_items.quantity) as revenue,'
                . ' COUNT(DISTINCT marketplace_order_items.order_id) as orders'
            )
            ->groupByRaw('CAST(o.created_at AS DATE)')
            ->orderByRaw('CAST(o.created_at AS DATE)')
            ->get();

        $topProducts = $base()
            ->selectRaw(
                'marketplace_order_items.product_id, marketplace_order_items.product_name,'
                . ' SUM(marketplace_order_items.quantity) as qty,'
                . ' SUM(marketplace_order_items.price * marketplace_order_items.quantity) as revenue'
            )
            ->groupBy('marketplace_order_items.product_id', 'marketplace_order_items.product_name')
            ->orderByDesc('qty')
            ->limit(5)
            ->get();

        $payouts = MarketplacePayout::query()
            ->where('seller_id', $sellerId)
            ->selectRaw('status, COUNT(*) as n, COALESCE(SUM(amount), 0) as total')
            ->groupBy('status')
            ->get();

        return [
            'totals' => [
                'gross'      => $gross,
                'net'        => $net,
                'commission' => round($gross - $net, 2),
                'units'      => (int) ($t->units ?? 0),
                'orders'     => (int) ($t->orders ?? 0),
                'customers'  => (int) ($t->customers ?? 0),
                'products'   => Product::query()->where('seller_id', $sellerId)->count(),
            ],
            'daily'        => $daily,
            'top_products' => $topProducts,
            'payouts'      => $payouts,
        ];
    }
}
