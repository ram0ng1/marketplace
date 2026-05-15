<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Carbon\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\Product;

class DashboardStatsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $totalRevenue = (float) Order::where('payment_status', 'paid')->sum('total');
        $paidOrders   = Order::where('payment_status', 'paid')->count();
        $pending      = Order::where('status', 'Pending')->count();
        $products     = Product::count();
        $customers    = Order::whereNotNull('user_id')->distinct('user_id')->count('user_id');

        // Last 30 days daily revenue
        $from = Carbon::now()->subDays(30)->startOfDay();
        $daily = Order::where('payment_status', 'paid')
            ->where('created_at', '>=', $from)
            ->selectRaw('DATE(created_at) as d, SUM(total) as revenue, COUNT(*) as orders')
            ->groupBy('d')
            ->orderBy('d')
            ->get();

        // Status breakdown
        $byStatus = Order::selectRaw('status, COUNT(*) as n')
            ->groupBy('status')
            ->pluck('n', 'status');

        // Top products
        $topProducts = Order::where('payment_status', 'paid')
            ->join('marketplace_order_items as oi', 'oi.order_id', '=', 'marketplace_orders.id')
            ->selectRaw('oi.product_id, oi.product_name, SUM(oi.quantity) as qty, SUM(oi.price * oi.quantity) as revenue')
            ->groupBy('oi.product_id', 'oi.product_name')
            ->orderByDesc('qty')
            ->limit(5)
            ->get();

        return new JsonResponse(['data' => [
            'totals' => [
                'revenue'   => round($totalRevenue, 2),
                'orders'    => $paidOrders,
                'pending'   => $pending,
                'products'  => $products,
                'customers' => $customers,
            ],
            'daily'       => $daily,
            'by_status'   => $byStatus,
            'top_products'=> $topProducts,
        ]]);
    }
}
