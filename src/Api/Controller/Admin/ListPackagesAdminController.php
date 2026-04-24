<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Illuminate\Support\Facades\DB;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Lista todos os produtos configurados como pacote Composer (package_name
 * preenchido), com estatísticas de acesso e receita agregadas.
 */
class ListPackagesAdminController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $q = $request->getQueryParams();

        $query = Product::with('digital', 'category')
            ->whereNotNull('package_name')
            ->orderBy('package_name');

        if (! empty($q['search'])) {
            $s = '%' . $q['search'] . '%';
            $query->where(fn ($w) => $w
                ->where('package_name', 'like', $s)
                ->orWhere('name', 'like', $s));
        }
        if (! empty($q['billing_cycle'])) {
            $query->where('billing_cycle', $q['billing_cycle']);
        }
        if (isset($q['active']) && $q['active'] !== '') {
            $query->where('active', (bool) $q['active']);
        }

        $products = $query->get();
        if ($products->isEmpty()) {
            return new JsonResponse(['data' => []]);
        }
        $ids = $products->pluck('id');

        // Agregados por produto em 2 queries:
        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];

        $subsAgg = Subscription::selectRaw('product_id, status, COUNT(*) as n')
            ->whereIn('product_id', $ids)
            ->groupBy('product_id', 'status')
            ->get()
            ->groupBy('product_id');

        $oneTimeAgg = OrderItem::selectRaw('product_id, COUNT(DISTINCT marketplace_orders.user_id) as users, SUM(marketplace_order_items.price * marketplace_order_items.quantity) as revenue')
            ->join('marketplace_orders', 'marketplace_orders.id', '=', 'marketplace_order_items.order_id')
            ->whereIn('marketplace_order_items.product_id', $ids)
            ->where('marketplace_orders.payment_status', 'paid')
            ->groupBy('marketplace_order_items.product_id')
            ->get()
            ->keyBy('product_id');

        $rows = $products->map(function (Product $p) use ($subsAgg, $oneTimeAgg, $activeStatuses) {
            $subs = $subsAgg->get($p->id, collect());
            $active    = $subs->whereIn('status', $activeStatuses)->sum('n');
            $cancelled = $subs->where('status', 'cancelled')->sum('n');
            $past_due  = $subs->where('status', 'past_due')->sum('n');
            $incomplete= $subs->where('status', 'incomplete')->sum('n');
            $totalSubs = $subs->sum('n');

            $ot = $oneTimeAgg->get($p->id);

            return [
                'id'              => $p->id,
                'package_name'    => $p->package_name,
                'product_name'    => $p->name,
                'category'        => $p->category?->name,
                'billing_cycle'   => $p->billing_cycle,
                'price'           => (float) $p->price,
                'active'          => (bool) $p->active,
                'version'         => $p->digital?->version,
                'version_updated_at' => $p->digital?->version_updated_at?->toIso8601String(),
                'has_file'        => (bool) $p->digital,
                'stripe_price_id' => $p->stripe_price_id,
                'stripe_product_id' => $p->stripe_product_id,
                'subs' => [
                    'active'     => (int) $active,
                    'past_due'   => (int) $past_due,
                    'incomplete' => (int) $incomplete,
                    'cancelled'  => (int) $cancelled,
                    'total'      => (int) $totalSubs,
                ],
                'one_time_buyers' => (int) ($ot?->users ?? 0),
                'one_time_revenue'=> (float) ($ot?->revenue ?? 0),
            ];
        });

        return new JsonResponse(['data' => $rows->values()]);
    }
}
