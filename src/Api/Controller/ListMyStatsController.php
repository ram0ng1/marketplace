<?php

namespace Ramon\Marketplace\Api\Controller;

use Flarum\Http\RequestUtil;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\Exception\NotAuthenticatedException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\Order;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\RefundRequest;
use Ramon\Marketplace\Seller;
use Ramon\Marketplace\Service\PackageRegistry;
use Ramon\Marketplace\Service\ProductOwnership;
use Ramon\Marketplace\Subscription;

/**
 * Resumo da conta em UMA requisição com COUNT(*) — substitui as 6
 * chamadas que o hub fazia (cada uma baixando a lista inteira só pra
 * contar). Numbers aparecem rápido, sem barreira de 6 round-trips.
 */
class ListMyStatsController implements RequestHandlerInterface
{
    public function __construct(
        protected ProductOwnership $ownership,
        protected PackageRegistry $packages,
        protected SettingsRepositoryInterface $settings,
    ) {}

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        if ($actor->isGuest()) throw new NotAuthenticatedException();
        $uid = (int) $actor->id;

        $coursesEnabled = (bool) $this->settings->get('marketplace.course_enabled', '1');
        $refundsEnabled = (bool) $this->settings->get('marketplace.refund_requests_enabled', '1');

        $lastOrder = Order::query()->where('user_id', $uid)->orderByDesc('id')->first(['total', 'created_at', 'reference']);

        $downloadsCount = OrderItem::query()
            ->where('product_type', 'digital')
            ->whereHas('order', fn ($q) => $q->where('user_id', $uid)->where('payment_status', 'paid'))
            ->whereHas('product', fn ($q) => $q->whereNull('package_name')->whereNull('course_id')->where('type', 'digital'))
            ->count();

        $activeStatuses = [...Subscription::ACTIVE_STATUSES, ...Subscription::GRACE_STATUSES];

        // Contagem de produtos do vendedor (0 quando o ator não tem loja) — alimenta
        // o card "Meus produtos" do hub, atalho para a área de vendas.
        $productsCount = Product::query()
            ->whereIn('seller_id', Seller::query()->toBase()->select('id')->where('user_id', $uid))
            ->count();

        $subs = Subscription::query()->toBase()
            ->where('user_id', $uid)
            ->selectRaw('COUNT(*) as total')
            ->selectSub(
                Subscription::query()->toBase()
                    ->selectRaw('COUNT(*)')
                    ->where('user_id', $uid)
                    ->whereIn('status', $activeStatuses),
                'active'
            )
            ->first();

        $refunds = $refundsEnabled
            ? RefundRequest::query()->toBase()
                ->where('user_id', $uid)
                ->selectRaw('COUNT(*) as total')
                ->selectRaw("COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending")
                ->first()
            : null;

        return new JsonResponse(['data' => [
            'products_count'          => $productsCount,
            'orders_count'            => Order::query()->where('user_id', $uid)->count(),
            'downloads_count'         => $downloadsCount,
            'packages_count'          => $this->packages->countForUser($actor),
            'courses_count'           => $coursesEnabled ? $this->coursesCount($actor) : 0,
            'subscriptions_count'     => (int) ($subs->total ?? 0),
            'subscriptions_active'    => (int) ($subs->active ?? 0),
            'refund_requests_count'   => (int) ($refunds->total ?? 0),
            'refund_requests_pending' => (int) ($refunds->pending ?? 0),
            'last_order_total'        => $lastOrder?->total !== null ? (float) $lastOrder->total : null,
            'last_order_date'         => $lastOrder?->created_at?->toIso8601String(),
            'last_order_reference'    => $lastOrder?->reference,
        ]]);
    }

    protected function coursesCount($actor): int
    {
        $linkedProductIds = Product::query()->whereNotNull('course_id')->pluck('id')->all();
        if (empty($linkedProductIds)) return 0;

        $accessible = array_values(array_unique(array_merge(
            $this->ownership->ownedFromSet($actor, $linkedProductIds),
            $this->ownership->grantedFromSet($actor, $linkedProductIds),
        )));
        if (empty($accessible)) return 0;

        return Course::query()
            ->whereIn('id', Product::query()->toBase()->select('course_id')->whereIn('id', $accessible)->whereNotNull('course_id'))
            ->where('active', true)
            ->count();
    }
}
