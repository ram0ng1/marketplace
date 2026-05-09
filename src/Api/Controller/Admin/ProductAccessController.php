<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Flarum\Http\Exception\RouteNotFoundException;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\OrderItem;
use Ramon\Marketplace\Product;
use Ramon\Marketplace\Subscription;

/**
 * Retorna todos os usuários que têm acesso a um produto específico,
 * consolidando compras one-time pagas e assinaturas.
 *
 * GET /marketplace/admin/products/{id}/access
 */
class ProductAccessController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $id = (int) ($request->getQueryParams()['id'] ?? 0);
        $product = Product::find($id);
        if (! $product) throw new RouteNotFoundException();

        // One-time purchases
        $oneTime = OrderItem::with('order.user')
            ->whereHas('order', fn ($q) => $q->where('payment_status', 'paid'))
            ->where('product_id', $product->id)
            ->get()
            ->map(fn ($it) => [
                'kind'         => 'one_time',
                'user_id'      => $it->order?->user_id,
                'username'     => $it->order?->user?->username ?? $it->order?->full_name,
                'email'        => $it->order?->email,
                'order_id'     => $it->order_id,
                'order_ref'    => $it->order?->reference,
                'status'       => 'paid',
                'started_at'   => $it->order?->paid_at?->toIso8601String(),
                'ends_at'      => null,
                'can_cancel'   => false,
            ])
            ->filter(fn ($r) => $r['user_id']);

        // Subscriptions (todos, inclusive cancelados — admin precisa ver histórico)
        $subs = Subscription::with('user')
            ->where('product_id', $product->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($s) => [
                'kind'         => 'subscription',
                'user_id'      => $s->user_id,
                'username'     => $s->user?->username,
                'email'        => $s->user?->email,
                'subscription_id'      => $s->id,
                'stripe_subscription_id' => $s->stripe_subscription_id,
                'status'       => $s->status,
                'cancel_at_period_end' => (bool) $s->cancel_at_period_end,
                'started_at'   => $s->started_at?->toIso8601String(),
                'ends_at'      => $s->current_period_end?->toIso8601String(),
                'ended_at'     => $s->ended_at?->toIso8601String(),
                'can_cancel'   => $s->hasAccess(),
            ]);

        return new JsonResponse([
            'data' => [
                'product' => [
                    'id'             => $product->id,
                    'name'           => $product->name,
                    'package_name'   => $product->package_name,
                    'billing_cycle'  => $product->billing_cycle,
                    'stripe_price_id'=> $product->stripe_price_id,
                ],
                'one_time'      => $oneTime->values(),
                'subscriptions' => $subs->values(),
            ],
        ]);
    }
}
