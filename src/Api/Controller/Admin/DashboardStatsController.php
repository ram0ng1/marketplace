<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;

class DashboardStatsController extends AbstractAdminController
{
    /**
     * TTL do cache de estatísticas. Curto o suficiente pra refletir
     * pedidos novos em até 5min; longo o bastante pra cortar várias
     * aggregations em fóruns com dezenas de milhares de pedidos.
     */
    protected const CACHE_TTL_SECONDS = 300;

    public function __construct(
        protected CacheRepository $cache,
    ) {}

    /**
     * Bucket por bloco de TTL — `floor(time()/TTL)` alinha automaticamente
     * quando o TTL muda, sem precisar invalidar manualmente.
     */
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $bucket = (int) floor(time() / self::CACHE_TTL_SECONDS);
        $key = 'mp.admin.stats.' . $bucket;

        $payload = $this->cache->remember($key, self::CACHE_TTL_SECONDS, function () {
            return $this->buildPayload();
        });

        return new JsonResponse(['data' => $payload]);
    }

    protected function buildPayload(): array
    {
        $totalRevenue = (float) Order::where('payment_status', 'paid')->sum('total');
        $paidOrders   = Order::where('payment_status', 'paid')->count();
        $pending      = Order::where('status', 'Pending')->count();
        $products     = Product::count();
        $customers    = Order::whereNotNull('user_id')->distinct('user_id')->count('user_id');

        $from = Carbon::now()->subDays(30)->startOfDay();
        $daily = Order::where('payment_status', 'paid')
            ->where('created_at', '>=', $from)
            ->selectRaw('CAST(created_at AS DATE) as d, SUM(total) as revenue, COUNT(*) as orders')
            ->groupByRaw('CAST(created_at AS DATE)')
            ->orderByRaw('CAST(created_at AS DATE)')
            ->get();

        $byStatus = Order::selectRaw('status, COUNT(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        $topProducts = Order::where('payment_status', 'paid')
            ->join('marketplace_order_items as oi', 'oi.order_id', '=', 'marketplace_orders.id')
            ->selectRaw('oi.product_id, oi.product_name, SUM(oi.quantity) as qty, SUM(oi.price * oi.quantity) as revenue')
            ->groupBy('oi.product_id', 'oi.product_name')
            ->orderByDesc('qty')
            ->limit(5)
            ->get();

        return [
            'totals' => [
                'revenue'   => round($totalRevenue, 2),
                'orders'    => $paidOrders,
                'pending'   => $pending,
                'products'  => $products,
                'customers' => $customers,
            ],
            'daily'        => $daily,
            'by_status'    => $byStatus,
            'top_products' => $topProducts,
        ];
    }
}
